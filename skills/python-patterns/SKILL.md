---
name: python-patterns
description: "Load before reading or changing Python. Covers helper scope, compatibility, pandas, effect parameters and testing."
---

# Python Patterns

Keep a helper used by one operation inside that operation. A leading underscore still allows imports. Apply the wider-scope exceptions in `Structure and visibility` before moving it to module scope.

- For Python 3.12+ projects using PEP 695, prefer inline generics over new `TypeVar`/`Generic` scaffolding.
- Use `@functools.cache` on resource constructors only when shared lifetime and cleanup semantics are safe.

## Pandas Patterns
- pandas merges match null keys to each other. `validate=` checks key cardinality, not match completeness; use it for required cardinality not already guaranteed. `indicator=True` can expose unmatched rows when completeness matters.
- pandas arithmetic and assignment align on index labels. Establish whether the operation needs label or positional alignment; preserve meaningful labels and resolve unintended misalignment.
- `groupby` drops null group keys by default; use `dropna=False` when those rows belong in the result.
- Normalize columns and types so pandas pipelines accept empty DataFrames. Guard `df.empty` only before operations requiring rows, such as `.iloc[0]`.
- Refer to `data-engineering` for rules on keys, grain, joins, time, schema, ordering and aggregation.

## Effects and tests

Take effects as keyword parameters and test with plain fakes:

```python
def refund(order_id: OrderId, *, load_order: Callable[[OrderId], Order], issue: Callable[[Refund], None]) -> RefundDecision:
    decision = decide_refund(load_order(order_id))  # pure; its tests use values alone
    match decision:
        case Refund() as approved:
            issue(approved)
    return decision

def test_paid_order_is_refunded_once():
    issued: list[Refund] = []
    refund(OrderId("o1"), load_order=lambda _: paid_order, issue=issued.append)
    assert issued == [Refund(OrderId("o1"), cents=500)]
```

- Assert what the fake recorded, not `Mock` call order or arguments.
- Bind real effects at the entrypoint, e.g. `partial(refund, load_order=db.load_order, issue=gateway.refund)`. Leave effect parameters without defaults, so a test that forgets one fails instead of reaching real IO.
- Take `now` and `rng` as effect parameters, also without defaults, instead of patching `datetime` or `random`.
- Use `monkeypatch` only for process state the code cannot receive as a parameter, such as an environment variable a third-party library reads.
