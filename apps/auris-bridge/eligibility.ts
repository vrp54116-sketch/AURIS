export function eligible(text: string) {
  return (
    !!text.trim() &&
    text.length <= 320 &&
    !/(?:[a-z][\w+.-]*:\/\/|(?:mailto|tel|data|javascript):|www\.|localhost[:/]|(?:\d{1,3}\.){3}\d{1,3}|[\p{L}\d-]+\.[\p{L}]{2,}|(?:\d[ -]?){4,}|\b(?:password|otp|passcode|cvv|pin)\b)/iu.test(
      text,
    )
  );
}
