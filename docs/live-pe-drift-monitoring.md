# Live Prism Element drift monitoring

Current appliance downloads: [Stable Standard, Airgap and Minimal](appliance-stable.md),
built 8 December 2026 at source `3f28071`. Earlier [Build #72 disks](appliance-build-72.md) retain source `f9eee7e`. Historical package reference:
`a3c9c79` / `v1.8.5-rc1-636f191` (not the current QCOW2 build). See [current build and documentation status](current-status.md).

Live PE monitoring compares approved DNS, NTP and Pulse settings with fresh
read-only API results on every manual, run-now and scheduled check. It does not
change Prism settings. Existing Last Applied and Stored Snapshot policies keep
their configuration-comparison behavior; they do not poll Prism.

## Configure a baseline

1. Add a credential reference in Global Config with a PE account authorized to
   read the three settings. Use the least privileges supported by your release.
   Never put a password in the drift policy or baseline.
2. Save a YAML configuration such as this example in Config Files:

```yaml
clusters:
  pe.example.com:
    pe_credential: pe_monitor
    name_servers_list:
      - 192.0.2.53
    ntp_servers_list:
      - ntp.example.com
    enable_pulse: false
```

3. In Drift Detection select the file, choose **Live Prism Element**, and run a
   check. Review every finding and any collection errors.
4. Add an Automation policy. Select **Live Prism Element**, set its UTC schedule,
   choose notification behavior and save it enabled. Use **Drift or unknown** to
   receive alerts for unavailable settings as well as differences. Notifications
   use the existing configured webhook; they require that webhook to be set up.
5. Use the pencil button (**Edit schedule**) to change the name, file, workflow
   scope, baseline, schedule, notification mode or enabled state. Saving updates
   the same policy and re-registers its schedule. Run it now to verify changes.

An explicit HTTPS endpoint with a custom port is also accepted as the cluster
key. Bare hosts/IPs use HTTPS port 9440. At most 16 clusters are accepted per
baseline. Every cluster needs a credential reference and at least one monitored
setting. Omitted settings are not monitored; an empty DNS/NTP list explicitly
requests no servers. Other configuration fields are neither compared nor saved
in live drift results. DNS/NTP order, duplicates, hostname case and trailing dots
are normalized. This is settings drift, not DNS/NTP service-health testing.

## Trust and API compatibility

Older YAML without TLS fields verifies the PE certificate and hostname. For deployment/recovery, a saved monitoring intent may explicitly select `pe_verify_tls: false` with `pe_tls_bypass_reason`; see [PE TLS options](pe-tls-options.md). For verified mode, Install your PE CA in
the appliance/container trust store, or mount a PEM CA bundle and configure
Python's `SSL_CERT_FILE`. Include the certificate chain and connect using a name
or IP present in the certificate SAN. Exceptions apply only to this saved monitoring intent; global and PC trust are unchanged.

The collector uses only GET requests to the installed ZTF legacy PE contracts:

- `/PrismGateway/services/rest/v1/cluster/name_servers` (JSON string array)
- `/PrismGateway/services/rest/v1/cluster/ntp_servers` (JSON string array)
- `/PrismGateway/services/rest/v1/pulse` (`enable` boolean)

Redirects and environment HTTP proxies are disabled to prevent credential
forwarding. Requests have a 10-second timeout and 1 MiB response limit.
Credentials are resolved afresh using the existing Global Config reference
lookup. No raw response bodies or credentials are retained in drift findings.
Admin and operator roles can collect and edit policies; viewers can read results.

Connection, TLS, authentication, unsupported response and parse failures produce
**Unknown** findings, not Matched. Confirmed differences remain **Drifted** even
when another setting is unknown; inspect the Unknown count and collection errors.

### Connection Diagnostics

Each failed setting retains Unknown with an actionable, sanitized message:

| Message | Operator action |
|---|---|
| TLS certificate trust failed | Install the approved issuing CA chain in the container trust bundle or `SSL_CERT_FILE`. |
| TLS hostname/IP mismatch | Use a target DNS name/IP covered by the certificate SAN, or replace the PE certificate. Adding a CA does not fix a SAN mismatch. |
| TLS certificate validity failed | Check certificate dates and the appliance clock. |
| TLS certificate verification failed | Review certificate validity and the approved CA chain; this is the fallback for other verification failures. |
| TLS trust configuration could not be loaded | Check that the configured CA bundle is readable and valid PEM. |
| TLS handshake failed | Check the HTTPS port and supported TLS configuration. |
| DNS resolution failed | Check the target hostname and DNS resolution from inside the container. |
| Network timeout, connection refused or network unreachable | Check container routing, firewall rules, PE service and the configured port. |
| Network connection failed | Investigate other connection failures, such as a dropped connection. |

The first TLS failure may mask another: after repairing trust, rerun to detect a
possible SAN mismatch. No credentials, raw exception messages, certificate contents
or local filesystem paths are included in these errors. HTTP status errors remain
separate from transport errors. Certificate-unverified collections retain their selected TLS policy in collection metadata.

Each run records collection-start time, completion time and target endpoints.
Schedules persist through application restarts; missed downtime runs are not a
continuous-monitoring guarantee. No Prism Central collection or automatic
remediation is included.

## Acceptance test

On an authorized test cluster, establish a matched baseline, change one monitored
setting in Prism, wait for a scheduled run and verify the specific difference.
Restore the approved setting and verify a later fresh run matches. Test an
unreachable endpoint or insufficient permissions and verify Unknown. Restart
the appliance and confirm the enabled policy runs again. Validate these legacy
API response contracts on your installed AOS version before operational use.

Automated tests cover collection contracts, error handling, scheduling callbacks,
policy persistence/editing and UI flows using test doubles. They do not establish
live AOS compatibility or vendor support.
