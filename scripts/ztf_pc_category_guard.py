"""Opt-in PC-wide USER key/value creation; no update, batch API or write retry."""
import base64
from copy import deepcopy
import json
import ssl
import urllib.error
import urllib.parse
import urllib.request
import uuid

CATEGORY_POLICY_VERSION = 1
ROOT = '/api/prism/v4.0/config/'
LIMIT = 100
MAX_ENTITIES = 50000


class CategoryGuardError(ValueError):
    """Fixed operator-safe errors, without target response or credential text."""


def fail(message):
    raise CategoryGuardError(message)


def canonical_uuid(value):
    try:
        parsed = uuid.UUID(value)
        if not parsed.int or str(parsed) != value:
            raise ValueError()
        return value
    except (ValueError, TypeError, AttributeError):
        fail('Category checks require canonical non-nil PC and category UUIDs.')


def plain(value, maximum, identity=False):
    if (not isinstance(value, str) or len(value) > maximum
            or any(ord(c) < 32 or ord(c) == 127 for c in value)
            or identity and (not value.strip() or value.startswith('$') or '/' in value)):
        fail('Category names, values and descriptions must use bounded plain text; reserved names are unsupported.')
    return value


def category_intent(data):
    pc = canonical_uuid(data.get('expected_pc_uuid'))
    if data.get('acknowledge_pc_wide') is not True:
        fail('Acknowledge the PC-wide scope before checked category creation.')
    verify = data.get('verify_tls', True)
    if type(verify) is not bool:
        fail('Category TLS verification must be a boolean.')
    if not verify and len(plain(data.get('tls_bypass_reason'), 500).strip()) < 10:
        fail('An explicit per-run TLS exception reason is required.')
    categories = data.get('categories')
    if not isinstance(categories, list) or not categories or len(categories) > 1000:
        fail('Provide a non-empty bounded category creation list.')
    pairs, keys = [], set()
    for item in categories:
        if not isinstance(item, dict) or set(item) - {'name', 'values', 'description'}:
            fail('Only category name, values and optional description are supported.')
        key = plain(item.get('name'), 64, True)
        if key in keys:
            fail('Duplicate category keys or values in creation intent.')
        keys.add(key)
        values = item.get('values')
        if not isinstance(values, list) or not values or len(values) > 1000:
            fail('Provide a non-empty bounded list of category values.')
        seen = set()
        for value in values:
            value = plain(value, 64, True)
            if value in seen:
                fail('Duplicate category keys or values in creation intent.')
            seen.add(value)
            pair = {'key': key, 'value': value}
            if 'description' in item:
                pair['description'] = plain(item['description'], 1024)
            pairs.append(pair)
        if len(pairs) > 1000:
            fail('Checked category creation is limited to 1000 pairs per run.')
    return pc, pairs


def row_identity(row):
    if isinstance(row, dict) and row.get('$contract') == 'v3':
        plain(row.get('key'), 64, True); plain(row.get('value'), 64, True)
        return row['key'], row['value']
    if (not isinstance(row, dict) or row.get('$objectType') != 'prism.v4.config.Category'
            or not isinstance(row.get('key'), str) or not row['key'].strip()
            or not isinstance(row.get('value'), str) or not row['value'].strip()):
        fail('The category inventory contains unreadable identities.')
    canonical_uuid(row.get('extId'))
    return row['key'], row['value']


def verified_row(row, wanted, previous=None):
    if row_identity(row) != (wanted['key'], wanted['value']) or row.get('type') != 'USER':
        fail('The exact USER category identity could not be verified; system/internal categories are blocked.')
    if row.get('$contract') != 'v3':
        canonical_uuid(row.get('ownerUuid'))
    if 'description' in wanted and row.get('description') != wanted['description']:
        fail('Existing category description differs or is unreadable; use a separately reviewed description update.')
    if previous and row.get('$contract') == 'v3' and row != previous:
        fail('Category evidence changed; reconcile without updating the key or value.')
    if previous and row.get('$contract') != 'v3' and (row['extId'] != previous['extId'] or row['ownerUuid'] != previous['ownerUuid']):
        fail('Category identity or ownership changed; reconcile before another attempt.')
    return row


class CategoryClient:
    """Use existing resolved PC credentials with an uncached, non-retrying transport."""
    def __init__(self, data):
        self.pc, self.pairs = category_intent(data)
        utility = data['v4_api_util']
        host, port = utility.ip_address, utility.port
        if not isinstance(host, str) or host != data.get('pc_ip'):
            fail('The category session does not match the selected PC endpoint.')
        try:
            port = int(port)
            netloc = '[' + host + ']' if ':' in host else host
            target = urllib.parse.urlsplit('https://' + netloc + ':' + str(port))
            if (not 1 <= port <= 65535 or target.hostname != host.lower()
                    or target.username or target.password or target.path or target.query or target.fragment):
                raise ValueError()
        except (ValueError, TypeError):
            fail('Provide a specific PC host and valid HTTPS port.')
        self.base = target.geturl()
        if not isinstance(utility.user, str) or not isinstance(utility.pwd, str) or not utility.user or not utility.pwd:
            fail('A resolved PC credential is required.')
        self.authorization = 'Basic ' + base64.b64encode((utility.user + ':' + utility.pwd).encode()).decode()
        context = ssl.create_default_context() if data.get('verify_tls', True) else ssl._create_unverified_context()

        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *args, **kwargs):
                return None

        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(),
                                                urllib.request.HTTPSHandler(context=context))

    def request(self, method, path, body=None):
        if method not in {'GET', 'POST'} or not path.startswith(ROOT):
            fail('Unsupported category guard request.')
        headers = {'Authorization': self.authorization, 'Content-Type': 'application/json',
                   'Accept': 'application/json', 'Cache-Control': 'no-cache'}
        if method == 'POST':
            if path != ROOT + 'categories':
                fail('Only category creation is permitted.')
            headers['Ntnx-Request-Id'] = str(uuid.uuid4())
        request = urllib.request.Request(self.base + path, method=method, headers=headers,
                                         data=json.dumps(body).encode() if body is not None else None)
        try:
            with self.opener.open(request, timeout=30) as response:
                if response.status != (201 if method == 'POST' else 200):
                    fail('Unsupported category response contract; reconcile manually, without replay.')
                raw = response.read(2 * 1024 * 1024 + 1)
                if len(raw) > 2 * 1024 * 1024:
                    raise ValueError()
                result = json.loads(raw)
                if not isinstance(result, dict) or 'data' not in result:
                    raise ValueError()
                return result
        except CategoryGuardError:
            raise
        except Exception:
            fail('Category transport, TLS or response verification failed; reconcile manually, without replay.')

    def identity(self):
        response = self.request('GET', ROOT + 'domain-managers')
        if (response.get('metadata', {}).get('totalAvailableResults') != 1
                or type(response.get('metadata', {}).get('totalAvailableResults')) is not int
                or not isinstance(response['data'], list) or len(response['data']) != 1
                or not isinstance(response['data'][0], dict) or response['data'][0].get('extId') != self.pc):
            fail('PC identity is missing, ambiguous or different from the reviewed target.')

    def inventory(self):
        self.identity()
        rows, ids, pairs, total, page = [], set(), set(), None, 0
        while True:
            response = self.request('GET', ROOT + 'categories?' + urllib.parse.urlencode(
                {'$page': page, '$limit': LIMIT, '$orderby': 'key,value'}))
            metadata = response.get('metadata')
            count = metadata.get('totalAvailableResults') if isinstance(metadata, dict) else None
            data = response['data']
            if (type(count) is not int or not 0 <= count <= MAX_ENTITIES or total is not None and count != total
                    or not isinstance(data, list) or len(data) > LIMIT or len(rows) + len(data) > count
                    or not data and len(rows) != count):
                fail('Category inventory completeness could not be verified.')
            total = count
            for row in data:
                pair = row_identity(row)
                if row['extId'] in ids or pair in pairs:
                    fail('Category inventory contains duplicate identities or key/value pairs.')
                ids.add(row['extId']); pairs.add(pair)
            rows.extend(data)
            if len(rows) == total:
                self.identity()
                return {row_identity(row): row for row in rows}
            page += 1


class CheckedPcCategories:
    def run(self, **kwargs):
        if 'existing_entity_policy' not in self.data:
            return super().run(**kwargs)
        self._category_checked, self._category_failed = True, False
        try:
            if self.data['existing_entity_policy'] != 'verify-or-create':
                fail('Unsupported existing-entity policy; category creation stopped.')
            from framework.helpers.existing_entities import creation_lock
            with creation_lock():
                result = super().run(**kwargs)
                if self._category_failed or self.exceptions:
                    fail('Category creation or readback did not complete; reconcile before retrying.')
                return result
        except Exception as error:
            self.logger.error(str(error) if isinstance(error, CategoryGuardError) else 'Checked category creation failed; reconcile manually.')
            raise SystemExit(1) from None

    def _category_snapshot(self):
        rows = self._category_client.inventory()
        self._category_keys(rows)
        for wanted in self._category_client.pairs:
            pair = wanted['key'], wanted['value']
            row, previous = rows.get(pair), self._category_expected.get(pair)
            if previous is None:
                if row is not None:
                    fail('Category inventory changed after preflight; reconcile without replay.')
            elif row is None:
                fail('A requested category is missing during readback; reconcile without replay.')
            else:
                verified_row(row, wanted, previous)

    def _category_keys(self, rows):
        keys = {item['key'] for item in self._category_client.pairs}
        if any(row['key'] in keys and row.get('type') != 'USER' for row in rows.values()):
            fail('Requested category keys include system/internal or unknown types; no creation is permitted.')

    def execute(self, **kwargs):
        if not getattr(self, '_category_checked', False):
            return self._existing_entities_original_execute(**kwargs)
        try:
            if self.data.get('pc_api_version') == 'v3':
                from framework.helpers.pc_v3_checks import CategoryClient as V3CategoryClient
                self._category_client = V3CategoryClient(self.data)
            else:
                self._category_client = CategoryClient(self.data)
            rows = self._category_client.inventory()
            self._category_keys(rows)
            self._category_expected, self._category_decisions = {}, {}
            for wanted in self._category_client.pairs:
                pair = wanted['key'], wanted['value']
                row = rows.get(pair)
                self._category_expected[pair] = deepcopy(verified_row(row, wanted)) if row is not None else None
                self._category_decisions[pair] = 'ALREADY_CONFIGURED' if row is not None else 'CREATE'
            for wanted in self._category_client.pairs:
                pair = wanted['key'], wanted['value']
                if self._category_expected[pair] is not None:
                    self.logger.info('Existing category ALREADY_CONFIGURED; verified pair; creation skipped.')
                    continue
                self._category_snapshot()
                self.logger.info('Submitting one USER category create; uncertain results must be reconciled, never replayed.')
                if self.data.get('pc_api_version') == 'v3':
                    current = self._category_client.create(wanted)
                    self._category_expected[pair] = deepcopy(verified_row(current, wanted))
                    self._category_decisions[pair] = 'CREATED_AND_VERIFIED'
                    continue
                response = self._category_client.request('POST', ROOT + 'categories', wanted)
                created = verified_row(response['data'], wanted)
                current = self._category_client.request('GET', ROOT + 'categories/' + created['extId'])['data']
                self._category_expected[pair] = deepcopy(verified_row(current, wanted, created))
                self._category_decisions[pair] = 'CREATED_AND_VERIFIED'
        except Exception as error:
            self._category_failed = True
            self.exceptions.append(str(error) if isinstance(error, CategoryGuardError) else 'Category preflight or submission failed; reconcile without replay.')

    def verify(self, **kwargs):
        if not getattr(self, '_category_checked', False):
            return self._existing_entities_original_verify(**kwargs)
        if self._category_failed:
            return
        try:
            self._category_snapshot()
            decisions = {}
            for (key, value), decision in self._category_decisions.items():
                decisions.setdefault(key, {})[value] = decision
            self.results['Create_Categories'] = {key: 'PASS' for key in decisions}
            self.results['Existing_entity_check'] = decisions
            self.results['Existing_category_pc_uuid'] = self._category_client.pc
        except Exception as error:
            self._category_failed = True
            self.exceptions.append(str(error) if isinstance(error, CategoryGuardError) else 'Category readback failed; reconcile without replay.')
