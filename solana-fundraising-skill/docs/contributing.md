# Contributing Guide

## Adding Investors

1. Edit [investors/investors.json](../investors/investors.json)
2. Include all required fields per [schema.json](../investors/schema.json)
3. Add valid `source_url` from official site
4. Set `last_verified` to review date
5. Run `bash validate.sh`

## Adding Grants

1. Edit [grants/grants.json](../grants/grants.json)
2. Follow [schema.json](../grants/schema.json)
3. Use accurate official `url`
4. Run validation

## Modifying Scoring

1. Update [scoring-rubrics.md](../skill/references/scoring-rubrics.md)
2. Update [score_readiness.py](../skill/scripts/score_readiness.py)
3. Add/adjust tests in [tests/](../tests/)
4. Do not change weights without updating AGENTS.md

## Pull Request Checklist

- [ ] `bash validate.sh` passes
- [ ] No placeholder text (TODO, PLACEHOLDER)
- [ ] New investors have source_url
- [ ] Examples updated if output format changes
- [ ] AGENTS.md weights unchanged unless intentional

## Code Style

- Python: stdlib preferred; minimal dependencies
- Markdown: kit frontmatter conventions
- Honest, direct documentation tone
