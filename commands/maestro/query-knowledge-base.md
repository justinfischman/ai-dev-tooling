---
name: Query Knowledge Base
description: Search and extract context from the _notes/ wikilink knowledge base — finds relevant notes, follows links, and returns synthesized context
---

# Query Knowledge Base

Search the project's `_notes/` knowledge base to find relevant context for a question or topic.

## What the Knowledge Base Contains

The `_notes/` directory contains `.note-md` files organized as a wiki with wikilinks (`[[note-name]]`). Notes document:
- Architecture decisions and rationale
- Domain concepts and terminology
- Known issues and workarounds
- Integration details and gotchas
- Business logic context

## Step 1: Clarify the Query

If not clear from context, ask:
- What are you trying to understand or find?
- Is this for: architecture guidance / domain knowledge / debugging / implementation planning?

## Step 2: Invoke the Knowledge Navigator

Delegate to the `knowledge-navigator` agent with:
- The user's query
- The question or topic to find context for
- Whether to follow wikilinks deeply (for broad context) or stay shallow (for quick lookup)

The `knowledge-navigator` agent will:
1. Find relevant notes by keyword and semantic similarity
2. Follow wikilinks to related notes
3. Extract and synthesize relevant content
4. Return a structured context map

## Step 3: Present Results

Format findings as:

```
KNOWLEDGE BASE QUERY: {query}

Relevant Notes Found:
1. {note_name}.note-md
   Summary: {2-3 sentence summary of the note's content}
   Key insight: {the most relevant fact for this query}
   
2. {note_name}.note-md
   Summary: {summary}
   Key insight: {insight}

Synthesized Answer:
{2-4 paragraph synthesis of all relevant notes addressing the query}

Related Notes (not directly queried):
- [[note_name]] — {why it might be relevant}
- [[note_name]] — {why it might be relevant}

Gaps:
{Anything the query asked about that wasn't documented in _notes/}
```

## Step 4: Offer Follow-up

After presenting results:
1. Drill deeper into a specific note
2. Follow a specific wikilink
3. Search for a related concept
4. Create a new note to document something missing

## Creating Notes

If the knowledge base is missing important context, offer to create a new `.note-md` file:
- Use the `knowledge-navigator` agent to determine the right location and wikilinks
- Follow the existing note format observed in `_notes/`
