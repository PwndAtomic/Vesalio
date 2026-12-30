# Human-linked Uberon terms
Source: [Uberon basic release 2026-11-05](https://github.com/obophenotype/uberon/releases/tag/v2026-11-05). Uberon contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
2,519 concepts: entries tagged for the human reference atlas or FMA-linked entries with an exact name in the base model data. The subset includes identifiers, labels, exact synonyms, FMA cross-references, parent labels, and 13 definitions attributed to Uberon itself. Other definitions (including Wikipedia-attributed definitions) are excluded. FMA IDs are cross-references, not a copy of the FMA ontology.
Changes: extracted and compacted OBO fields, filtered terms, deduplicated synonyms; local exact-name matching happens at runtime. Uberon describes multiple species; a human-linked entry does not guarantee a human-specific definition. No mesh was added.
To regenerate in Vesalio-Old: download the pinned release's `uberon-basic.obo` file and run
```sh
python scripts/import-uberon.py uberon-basic.obo src/renderer/data/uberon-human.json data
```
