---
name: verify-piece-implementation
description: Knows how to verify an implemented Piece. Knows what a Piece shouldn't be and shouldn't have
---
- Verify code comments necessity. Change the code if the comment is introduced due to implementation ambiguity. For every comment decide if:
  - the code already says it -> delete the comment
  - it exists because of an ambiguity -> rework the code per the code-commenting skill
  - it explains a non-obvious why -> change the code so it's obvious
- Piece implementation should be self-contained. It shouldn't implement upfront functions, helper functions, that are left unused and untested in the code, that in fact were introduced only for later Pieces to use. Each Piece is responsible for testing and verifying correctness of the code it introduces. That's why a function should only be introduced if a given Piece will use it or if it's a fundamental feature that other Pieces will use and build upon.
