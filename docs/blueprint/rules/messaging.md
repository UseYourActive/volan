# Queues, events and outside systems

## Sending

Save the message in the same transaction as the data, and send it afterwards until it is accepted (outbox).

| | Sent before saving | Sent after saving | Saved first, then sent |
| --- | --- | --- | --- |
| Can say something that did not happen | yes | no | no |
| Can get lost | no | **yes** | no |
| Can arrive twice | yes | no | yes |

| Rule | Why | Checked by |
| --- | --- | --- |
| One sender at a time where the order matters | Two senders let "paid" overtake "ordered" | integration test |
| Every message has a number, and the receiver does the work once | It can arrive twice | integration test |
| Delete a message only after its work is saved | A crash in between must not lose it | integration test |
| After a failure, later messages of the same group wait | The order stays right | integration test |
| Every queue has a dead letter queue, an alarm and a tested way back | Failed messages are found and repeated | review |
| A timer arrives as a message or takes a lock | Otherwise every copy of the service runs it | review |
| Repeating over hours and days lives in the database | It must survive a deploy | review |

## Outside systems

One folder `integration.<system>`: `boundary` with the only class others may call, `control` with client, settings and sign-in, `entity` with their data, `exceptions`.

Write this table for the system first, then the code:

| Answer | Our fault class | Repeat | Counts for the circuit breaker | Log |
| --- | --- | --- | --- | --- |
| 400 | business | no | no | WARN |
| 401, 403 | access | no | yes | ERROR |
| timeout, network, 5xx | technical | yes, with a random pause | yes | ERROR |

| Rule | Why | Checked by |
| --- | --- | --- |
| Every call has a timeout, a limit of parallel calls and a circuit breaker | One slow partner must not stop us | review |
| Only calls that can safely happen twice are repeated | Money must not move twice | review |
| A call that moves money or goods has a state "asked, not known yet" | The answer can get lost | state test |
| Tests use a stand-in server that checks what we really send | A mocked class proves only that it was called | integration test |
