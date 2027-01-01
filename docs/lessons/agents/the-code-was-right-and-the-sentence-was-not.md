---
date: 2027-01-01
---
# The code was right and the sentence was not

On the first day, 2026-12-31, and the first half hour of the next one, the examiner rejected 31 of the 55 pull requests it read at the first look, and 42 times in all. Mostly the code did what the ticket asked, and a sentence was false: a new one nobody had tried ("its nightly copy has them too", without any nightly copy), or an old one in a file the change did not touch. A playbook for it existed, but no role and no prompt named it, and its search left out the comments in the code. A list of words such as "only" and "never" was in only 23 of the 42 passages that the rejections quote first, so a check for words was not built.
**Rule:** a step that every run needs is named in the prompt, not only kept in a folder. Each new sentence is proven like code, or left out.
