//! Android phone bridge (Stage 11): Android Keystore vault + pinned
//! TLS client, via JNI to the Kotlin `AurisBridge` object.
//!
//! - Device token + Mac pin fingerprint live only as AES-GCM ciphertext
//!   under a Keystore-held key (Kotlin side). No plaintext token ever
//!   touches SharedPreferences, files, localStorage, or logs.
//! - `pinFetch` (Kotlin) verifies the presented certificate's SHA-256
//!   fingerprint equals the user-verified pin BEFORE any request body
//!   is sent; a mismatch aborts. Pinned certificate validation + hostname
//!   verification (SAN auris.local) both still run. Certificate
//!   validation is never disabled; cleartext is refused.
//! - Shared text arrives only via ACTION_SEND (explicit user choice).

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhoneRequestResult {
    pub status: u16,
    pub body: String,
    pub pin_ok: bool,
}

#[cfg(target_os = "android")]
mod jni_bridge {
    use super::*;
    use jni::objects::{JObject, JString, JValueGen};
    use jni::{AttachGuard, JNIEnv, JavaVM};

    type Guard = AttachGuard<'static>;

    fn env() -> Result<Guard, String> {
        let ctx = ndk_context::android_context();
        if ctx.vm().is_null() {
            return Err("Android context not initialised".to_string());
        }
        // SAFETY: ctx.vm() is the *mut JavaVM published by the activity.
        let vm: JavaVM =
            unsafe { JavaVM::from_raw(ctx.vm().cast()) }.map_err(|e| e.to_string())?;
        let vm: &'static JavaVM = Box::leak(Box::new(vm));
        vm.attach_current_thread().map_err(|e| e.to_string())
    }

    fn jstring_to_string(env: &mut JNIEnv, obj: &JObject) -> Result<String, String> {
        let s_ref: &JString = obj.into();
        env.get_string(s_ref)
            .map(String::from)
            .map_err(|e| e.to_string())
    }

    fn find_instance(
        env: &mut JNIEnv<'static>,
        class_name: &str,
        field_sig: &str,
    ) -> Result<JObject<'static>, String> {
        let class = env
            .find_class(class_name)
            .map_err(|e| format!("Bridge class missing ({class_name}): {e}"))?;
        let owned = env
            .get_static_field(&class, "INSTANCE", field_sig)
            .map_err(|e| format!("Bridge instance missing: {e}"))?;
        owned.l().map_err(|e| e.to_string())
    }

    fn call_string(
        env: &mut JNIEnv,
        instance: &JObject,
        method: &str,
        sig: &str,
        args: &[JValueGen<&JObject>],
    ) -> Result<String, String> {
        let result = env
            .call_method(instance, method, sig, args)
            .map_err(|e| format!("Bridge call {method} failed: {e}"))?;
        let obj = result.l().map_err(|e| e.to_string())?;
        if obj.is_null() {
            return Err("Bridge returned no result.".to_string());
        }
        jstring_to_string(env, &obj)
    }

    pub fn vault_encrypt(key: &str, plaintext_b64: &str) -> Result<String, String> {
        let mut guard = env()?;
        let env: &mut JNIEnv<'static> = &mut guard;
        let instance = find_instance(
            env,
            "in/auris/app/AurisBridge",
            "Lin/auris/app/AurisBridge;",
        )?;
        let k = env.new_string(key).map_err(|e| e.to_string())?;
        let v = env
            .new_string(plaintext_b64)
            .map_err(|e| e.to_string())?;
        let k_obj: JObject<'static> = k.into();
        let v_obj: JObject<'static> = v.into();
        let args: Vec<JValueGen<&JObject>> =
            vec![JValueGen::Object(&k_obj), JValueGen::Object(&v_obj)];
        call_string(
            env,
            &instance,
            "vaultEncrypt",
            "(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
            &args,
        )
    }

    pub fn vault_decrypt(key: &str) -> Result<String, String> {
        let mut guard = env()?;
        let env: &mut JNIEnv<'static> = &mut guard;
        let instance = find_instance(
            env,
            "in/auris/app/AurisBridge",
            "Lin/auris/app/AurisBridge;",
        )?;
        let k = env.new_string(key).map_err(|e| e.to_string())?;
        let k_obj: JObject<'static> = k.into();
        let args: Vec<JValueGen<&JObject>> = vec![JValueGen::Object(&k_obj)];
        let result = env
            .call_method(
                &instance,
                "vaultDecrypt",
                "(Ljava/lang/String;)Ljava/lang/String;",
                &args,
            )
            .map_err(|e| format!("vaultDecrypt failed: {e}"))?;
        let obj = result.l().map_err(|e| e.to_string())?;
        if obj.is_null() {
            return Ok(String::new());
        }
        jstring_to_string(env, &obj)
    }

    pub fn platforms() -> Result<String, String> {
        let mut guard = env()?;
        let env: &mut JNIEnv<'static> = &mut guard;
        let instance = find_instance(env, "in/auris/app/AurisBridge", "Lin/auris/app/AurisBridge;")?;
        call_string(env, &instance, "installedPlatforms", "()Ljava/lang/String;", &[])
    }

    pub fn shared_text() -> Result<Option<String>, String> {
        let mut guard = env()?;
        let env: &mut JNIEnv<'static> = &mut guard;
        let instance = find_instance(
            env,
            "in/auris/app/AurisSharedText",
            "Lin/auris/app/AurisSharedText;",
        )?;
        let result = env
            .call_method(&instance, "take", "()Ljava/lang/String;", &[])
            .map_err(|e| format!("take failed: {e}"))?;
        let obj = result.l().map_err(|e| e.to_string())?;
        if obj.is_null() {
            return Ok(None);
        }
        jstring_to_string(env, &obj).map(Some)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn pin_fetch(
        host_header: &str,
        url: &str,
        method: &str,
        body_json: &str,
        bearer: Option<&str>,
        pairing_header: Option<&str>,
        expected_pin: &str,
        timeout_ms: i32,
    ) -> Result<PhoneRequestResult, String> {
        let mut guard = env()?;
        let env: &mut JNIEnv<'static> = &mut guard;
        let instance = find_instance(
            env,
            "in/auris/app/AurisBridge",
            "Lin/auris/app/AurisBridge;",
        )?;
        let hs = env.new_string(host_header).map_err(|e| e.to_string())?;
        let u = env.new_string(url).map_err(|e| e.to_string())?;
        let m = env.new_string(method).map_err(|e| e.to_string())?;
        let b = env.new_string(body_json).map_err(|e| e.to_string())?;
        let be = env
            .new_string(bearer.unwrap_or(""))
            .map_err(|e| e.to_string())?;
        let pa = env
            .new_string(pairing_header.unwrap_or(""))
            .map_err(|e| e.to_string())?;
        let pin = env
            .new_string(expected_pin)
            .map_err(|e| e.to_string())?;
        let (hs, u, m, b, be, pa, pin): (
            JObject<'static>,
            JObject<'static>,
            JObject<'static>,
            JObject<'static>,
            JObject<'static>,
            JObject<'static>,
            JObject<'static>,
        ) = (hs.into(), u.into(), m.into(), b.into(), be.into(), pa.into(), pin.into());
        let args: Vec<JValueGen<&JObject>> = vec![
            JValueGen::Object(&hs),
            JValueGen::Object(&u),
            JValueGen::Object(&m),
            JValueGen::Object(&b),
            JValueGen::Object(&be),
            JValueGen::Object(&pa),
            JValueGen::Object(&pin),
            JValueGen::Int(timeout_ms),
        ];
        let json = call_string(
            env,
            &instance,
            "pinFetch",
            "(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;I)Ljava/lang/String;",
            &args,
        )?;
        parse_result(&json)
    }

    fn parse_result(json: &str) -> Result<PhoneRequestResult, String> {
        let v: serde_json::Value =
            serde_json::from_str(json).map_err(|e| format!("Unreadable phone response: {e}"))?;
        Ok(PhoneRequestResult {
            status: v.get("status").and_then(|s| s.as_u64()).unwrap_or(0) as u16,
            body: v.get("body").and_then(|s| s.as_str()).unwrap_or("").to_string(),
            pin_ok: v.get("pinOk").and_then(|s| s.as_bool()).unwrap_or(false),
        })
    }
}

#[cfg(target_os = "android")]
pub fn vault_encrypt(key: &str, plaintext_b64: &str) -> Result<String, String> {
    jni_bridge::vault_encrypt(key, plaintext_b64)
}

#[cfg(target_os = "android")]
pub fn vault_decrypt(key: &str) -> Result<String, String> {
    jni_bridge::vault_decrypt(key)
}

#[cfg(not(target_os = "android"))]
pub fn vault_encrypt(_key: &str, _plaintext_b64: &str) -> Result<String, String> {
    Err("Keystore vault is Android-only.".to_string())
}

#[cfg(not(target_os = "android"))]
pub fn vault_decrypt(_key: &str) -> Result<String, String> {
    Err("Keystore vault is Android-only.".to_string())
}

#[allow(clippy::too_many_arguments)]
#[cfg(target_os = "android")]
pub fn pin_fetch(
    host_header: &str,
    url: &str,
    method: &str,
    body_json: &str,
    bearer: Option<&str>,
    pairing_header: Option<&str>,
    expected_pin: &str,
    timeout_ms: i32,
) -> Result<PhoneRequestResult, String> {
    jni_bridge::pin_fetch(
        host_header,
        url,
        method,
        body_json,
        bearer,
        pairing_header,
        expected_pin,
        timeout_ms,
    )
}

#[allow(clippy::too_many_arguments)]
#[cfg(not(target_os = "android"))]
pub fn pin_fetch(
    _host_header: &str,
    _url: &str,
    _method: &str,
    _body_json: &str,
    _bearer: Option<&str>,
    _pairing_header: Option<&str>,
    _expected_pin: &str,
    _timeout_ms: i32,
) -> Result<PhoneRequestResult, String> {
    Err("Pinned TLS client is Android-only. On macOS use the loopback hub.".to_string())
}

#[tauri::command]
pub fn phone_vault_encrypt(key: String, plaintext_b64: String) -> Result<String, String> {
    vault_encrypt(&key, &plaintext_b64)
}

#[tauri::command]
pub fn phone_vault_decrypt(key: String) -> Result<String, String> {
    vault_decrypt(&key)
}

/// Text the user explicitly shared to AURIS (ACTION_SEND), consumed once.
#[tauri::command]
pub fn phone_shared_text() -> Result<Option<String>, String> {
    #[cfg(target_os = "android")]
    {
        jni_bridge::shared_text()
    }
    #[cfg(not(target_os = "android"))]
    {
        Ok(None)
    }
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn phone_fetch(
    host_header: String,
    url: String,
    method: String,
    body_json: String,
    bearer: Option<String>,
    pairing_header: Option<String>,
    expected_pin: String,
    timeout_ms: Option<i32>,
) -> Result<PhoneRequestResult, String> {
    pin_fetch(
        &host_header,
        &url,
        &method,
        &body_json,
        bearer.as_deref(),
        pairing_header.as_deref(),
        &expected_pin,
        timeout_ms.unwrap_or(10_000),
    )
}

#[cfg(not(target_os = "macos"))]
#[tauri::command]
pub fn installed_platforms() -> Result<Vec<String>, String> {
    #[cfg(target_os = "android")]
    return Ok(jni_bridge::platforms()?.split(',').filter(|s| !s.is_empty()).map(String::from).collect());
    #[cfg(not(target_os = "android"))]
    Err("Discovery unavailable".into())
}
