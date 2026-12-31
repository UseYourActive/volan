# Volan

Volan is one place for your cars: papers and costs, map and trips, navigation, alerts, and later the phone as a key. It is for its owner and the people they invite, on an Android phone, in the browser and on an iPhone.

## Where to look

| Question | Answer |
| --- | --- |
| Is everything running? | [One look, and a button to repair it](health.md) |
| What happens at the moment? | [Status](https://UseYourActive.github.io/volan/status) |
| Which parts are there? | [Architecture](architecture/README.md) |
| What can Volan do, today and later? | [All features on one page](features.md) |
| Who else does this, and what can we do better? | [Business view: comparison, SWOT, processes](business/README.md) |
| How is it used, step by step? | [Use cases](use-cases/README.md) |
| How does it look? | [The look, with all drawings](design/README.md) |
| What does this word mean? | [Words](glossary.md) |
| Why is it built like this? | [Decisions](decisions/README.md) |
| I have an idea | Write it in one sentence with the form "Idea" on GitHub. The agents make tickets of it |

## The parts

| Folder | What it holds |
| --- | --- |
| `docs` | This site |
| `services/garage` | A business service |
| `web` | The client in the browser |
| `android` | The Android app |
| `api-gateway` | Which path leads to which service |
| `commons`, `test-data-generator` | What all services share, for running and for testing |
| `gitops` | Which version runs where, monitoring and alarms |
| `iac` | The cloud, as text |
| `feature-flags` | What is switched on |
| `agents`, `tools` | The agents, and the whole project on your computer |

What belongs to one part stands with that part: its requirements, its decisions, how to run it. Here stands what several of them share.
