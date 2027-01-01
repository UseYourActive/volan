# Cancel an order

![The customer asks to cancel. If the parcel is on its way it is sent back first. The shop asks the bank for the refund and confirms it with the amount.](cancel-an-order.svg)

**Starts when:** a customer no longer wants what they ordered
**Ends when:** the money is back
**Works today:** everything without a parcel on its way; returning a parcel is still done by phone

## Where it gets stuck

| At step | What happens | Who does what |
| --- | --- | --- |
| Sends the parcel back | It never arrives | After 14 days the shop asks the customer once |
| Pays the money back | The card has expired | The shop asks for an account number |

## Behind it

- Use case "Cancel an order", ORD-010, ORD-011
- The truth is `cancel-an-order.bpmn`. Change it there, with a free BPMN program or as text, then `node tools/checks/processes.mjs <file>` draws the picture again
