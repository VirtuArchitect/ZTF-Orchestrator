# Cluster record removal review

Scope: managed workspace metadata removal and recovery dialog navigation.

- DELETE is administrator-only through the existing authenticated role wrapper
  and rate limiter. No authentication or CSRF protection is bypassed.
- The service accepts only an integer operations revision and exact saved name.
  Both are checked under the existing operations lock. Stale requests, unknown
  records, maintenance and in-flight readbacks fail without modifying state.
- Only the selected cluster entry is removed. Attention items and all linked
  configuration, credential, pipeline, approval and recovery storage are retained.
  An existing structured audit event records actor and record ID, never secrets.
- There are no infrastructure requests, shell calls or new dependencies in the
  removal path. Removal is not cluster destruction or recovery-profile deletion.
- Dialog Close buttons are type button, retain Escape and focus handling, and
  never submit forms or grant execution permissions.

Residual limit: removing a workspace record hides its saved PE observation from
that workspace; retained attention and independent execution evidence remain.
Re-registering the cluster requires selecting its existing links again.
