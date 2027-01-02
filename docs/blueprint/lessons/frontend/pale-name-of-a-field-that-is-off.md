---
date: 2027-01-01
---
# The name of a field that is off was too pale

A field was off until another one was filled in, and `disabledInteractive` let the Tab key reach it. Such an input has `aria-disabled` and not `disabled`, and people still have to read what it is for. The pale grey of Angular Material had a contrast of only 3.3:1, and neither lint nor the component tests saw it.
**Rule:** the name of a field that is off and can be reached has the colour of the other names, set once in the theme. Whoever changes how a page looks makes the pictures and looks at this state too.
