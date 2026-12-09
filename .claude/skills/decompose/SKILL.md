---
name: decompose
description: Knows how to decompose a given feature, requirements into smaller workable pieces
---
# Glossary
## What a Piece must be
It is a change in the system that introduces or removes its capabilities or changes its behavior.
A single Piece is verifiable either by automated unit test, integration test, manual endpoint test, manual UI test.
A single Piece is a working change in a code or a system that is testable and commit-able.
All Pieces together, combined, implement a requested feature or requirements.
After all Pieces are finally combined they must pass an ultimate verification that will verify if the feature, requirements were implemented as intended.

# Understand
Understand how the system behaves now, what is the desired behavior, what is the difference between now and desired behavior.

# How to find pieces?
1. Find code that will be related, changed, used to implement a requested feature, requirements.
2. Determine clear group of changes that have a clear purpose and contain a step towards fulfilling a feature, requirements.
3. Determine a necessary contract changes between independent components.
4. Come up with verifications that should be conducted to verify a Piece. If the verification is hard to come up with, vague, it's verbose it most likely means the scope of a Piece is either to small or to big.
