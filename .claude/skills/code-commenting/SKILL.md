---
name: code-commenting
description: Knows what a code comment should be and what it shouldn't be
---
# What code comment shouldn't
- It shouldn't describe what a function does. A function signature, its name, params, a return type the class name it is in, the file name it is should already be descriptive enough.
- It shouldn't document what a type, param is for. if a class, type param, argument needs explanation what they are for it means the functions that use this param or the type they are part of are not descriptive enough by itself and should be refactored.

# What a code comment can
- Comment code that is only temporarily introduced and will soon be refactored or removed.
