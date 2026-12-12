"""Development only. Synthetic examples, never used for evaluation."""

import asyncio

from app import analysis
from app.contracts import Check

original = analysis.validate


def inspect(check, prediction):
    print(prediction)
    return original(check, prediction)


async def main():
    analysis.validate = inspect
    model = analysis.Analyzer()
    try:
        await model.prepare()
        for text in (
            "You clown, give me some space.",
            "Bewakoof, meri notes wapas do",
            "તમે મૂર્ખ છો, કામ પૂરું કરો",
            "Gadheda, mane samay aap",
            "Stop making noise, stupid!",
            "You moron, please return my book.",
            "चुप रहो बेवकूफ, शोर मत करो",
            "Idiot, mujhe mera book do",
            "મૂર્ખ, મારું પુસ્તક આપો",
        ):
            print(
                (
                    await model.analyze(
                        Check(text=text, consent=True, direction="outgoing")
                    )
                ).alternative
            )
    finally:
        await model.close()


asyncio.run(main())
