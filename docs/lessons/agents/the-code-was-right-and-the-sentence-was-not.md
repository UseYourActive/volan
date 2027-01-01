---
date: 2027-01-01
---
# The code was right and the sentence was not

In the first two days the examiner rejected 31 of the 55 pull requests it read at the first look, and 42 times in all. Nearly always the code did what the ticket asked, and a sentence was false: a new one nobody had tried ("the nightly copy has them too", without any nightly copy), or an old one in a file the change did not touch. A playbook for it existed, but no role and no prompt named it, and its search left out the comments in the code. A list of words such as "only" and "never" would have found 23 of the 42 quoted passages, so a check for words was not built.
**Rule:** a step that every run needs is named in the prompt, not only kept in a folder. Each new sentence is proven like code, or left out.
