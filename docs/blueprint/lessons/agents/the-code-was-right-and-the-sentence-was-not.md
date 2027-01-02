---
date: 2027-01-01
---
# The code was right and the sentence was not

In little more than one day a project rejected 31 of 55 pull requests at the first look. Mostly the code did what the ticket asked, and a sentence was false: a new one nobody had tried, or an old one in a file the change did not touch. A playbook for it existed, but no role and no prompt named it, and its search left out the comments in the code. A list of words such as "only" and "never" was in only 23 of 42 rejected passages, so a check for words was not built.
**Rule:** a step that every run needs is named in the prompt, not only kept in a folder. Each new sentence is proven like code, or left out. The prompt of every builder now names `agents/playbooks/documents-after-a-change.md`, and a test holds it.
