---
checked: 2026-12-31
---
# Processes in BPMN

Four processes in the standard notation [BPMN 2.0](https://www.omg.org/spec/BPMN/2.0/). A thin circle is the start and a thick one the end; a clock waits for a date; a diamond is a decision; each row is somebody who acts. The text below each diagram says which steps work today; the colours only repeat it: a red box works today, a white box with a black frame is in work, a white box with a grey frame comes later, a grey box happens outside Volan.

**To change one:** open the `.bpmn` file with [bpmn.io](https://demo.bpmn.io/) or Camunda Modeler, both free, and save it. Then `node tools/checks/processes.mjs docs/business/<name>.bpmn` draws the picture `<name>.svg` again; look at it. The `.bpmn` file is the truth, and the check `processes` refuses a picture that does not match it.

## A paper never runs out unnoticed

![A paper is entered, Volan shows the days left, waits until 30, 7 and 1 days before the end and sends a reminder. The owner renews it now or is reminded again.](renew-a-paper.svg)

Entering, [looking over all cars](../use-cases/see-what-ends-next.md) and [renewing](../use-cases/renew-a-paper.md) work today. **Waiting and reminding are in work:** the service already waits and makes the reminders, but no page ([#47](https://github.com/UseYourActive/volan/issues/47)) and no phone ([#2](https://github.com/UseYourActive/volan/issues/2)) shows them yet. They turn Volan from a list into a helper.

[Open it large](https://github.com/UseYourActive/volan/blob/main/docs/business/renew-a-paper.svg) · [the BPMN file](https://github.com/UseYourActive/volan/blob/main/docs/business/renew-a-paper.bpmn)

## From the pump to the cost per kilometre

![With a receipt the driver takes a photo, the phone reads it and the driver confirms. Without one the driver types. Volan saves the fill, works out the consumption and the cost.](fuel-to-cost.svg)

[Typing a fill](../use-cases/note-a-fill.md), the consumption and [the cost for each kilometre](../use-cases/see-what-the-car-costs.md) work today. The way through the camera comes later, and the driver always confirms what the phone has read.

[Open it large](https://github.com/UseYourActive/volan/blob/main/docs/business/fuel-to-cost.svg) · [the BPMN file](https://github.com/UseYourActive/volan/blob/main/docs/business/fuel-to-cost.bpmn)

## Picking up a friend on the way

![The driver chooses the destination and a friend, Volan works out the route over the friend with time and cost, leads there, waits, and leads on to the destination.](pick-up-a-friend.svg)

All of it comes later, after the map and the navigation ([#200](https://github.com/UseYourActive/volan/issues/200)).

[Open it large](https://github.com/UseYourActive/volan/blob/main/docs/business/pick-up-a-friend.svg) · [the BPMN file](https://github.com/UseYourActive/volan/blob/main/docs/business/pick-up-a-friend.bpmn)

## How an idea becomes a feature

![An idea on GitHub becomes tickets, agents build it with tests, the checks run, another agent reviews, and it is merged. Red checks or a refusal lead back to building.](idea-to-feature.svg)

This is how Volan is made today; the details stand with [the agents](../agents.md).

[Open it large](https://github.com/UseYourActive/volan/blob/main/docs/business/idea-to-feature.svg) · [the BPMN file](https://github.com/UseYourActive/volan/blob/main/docs/business/idea-to-feature.bpmn)
