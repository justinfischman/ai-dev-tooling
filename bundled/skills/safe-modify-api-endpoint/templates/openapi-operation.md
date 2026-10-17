<!-- Portable skill; edit this capsule directly. -->

# Step 7: Update API Spec

```yaml
paths:
  /new/path/{id}:
    post:
      summary: Updated endpoint description
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NewRequest'
```
