"""Import the supplied sectioned vendor CSV without losing rows or source text.

Run explicitly with --csv and --security-guide; existing source files are never
modified. PDF extraction is a development-only provenance check, not a runtime
dependency. The full guide is not copied into the application.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path


def import_catalogue(csv_path: Path, guide_path: Path) -> dict:
    from pypdf import PdfReader

    expected = ['Port Number', 'Transfer Protocol', 'Source', 'Bi-Directional',
                'Destination', 'Service', 'Description']
    rows, sections, section, ordinal = [], [], '', 0
    with csv_path.open(encoding='utf-8-sig', newline='') as handle:
        reader = csv.reader(handle, strict=True)
        previous_line = 0
        for row in reader:
            start_line = previous_line + 1
            previous_line = reader.line_num
            if not row or not any(cell.strip() for cell in row):
                continue
            if len(row) == 1:
                section, ordinal = row[0], 0
                if section in sections:
                    raise ValueError(f'Duplicate product section at line {start_line}')
                sections.append(section)
                continue
            if row == expected:
                continue
            if not section or len(row) != len(expected) or row[3] not in ('Yes', 'No'):
                raise ValueError(f'Invalid catalogue record at line {start_line}')
            ordinal += 1
            rows.append(dict(id=f'csv-{len(rows) + 1:04d}', section=section,
                             ordinal=ordinal, line=start_line, endLine=reader.line_num,
                             ports=row[0], protocol=row[1], source=row[2],
                             bidirectional=row[3] == 'Yes', destination=row[4],
                             service=row[5], description=row[6]))
    reader = PdfReader(guide_path)
    if 'FIREWALL BEST PRACTICES' not in reader.pages[181].extract_text():
        raise ValueError('Expected security-guide firewall guidance not found on page 182')
    return {
        'schemaVersion': 1,
        'source': {'name': csv_path.name, 'sha256': hashlib.sha256(csv_path.read_bytes()).hexdigest(),
                   'recordCount': len(rows), 'sectionCount': len(sections),
                   'versionScope': 'CSV export has no global product-version guarantee. Per-record limits are retained.'},
        'securityGuide': {'name': guide_path.name, 'sha256': hashlib.sha256(guide_path.read_bytes()).hexdigest(),
                          'title': 'AOS Security 7.6 - Security Guide', 'date': '2026-11-24',
                          'pages': [182, 183, 184, 191, 192],
                          'principles': [
                              {'page': 182, 'text': 'Use stateful firewalls and restrict management access to trusted endpoints.'},
                              {'page': 183, 'text': 'Account for logical, physical and service-specific segmentation.'},
                              {'page': 184, 'text': 'Distinguish management, backplane and RDMA traffic and their actual interfaces.'},
                              {'page': 191, 'text': 'Review segmented data-service addressing and Prism Central upgrade reachability.'},
                              {'page': 192, 'text': 'Review supported segmentation and avoid assuming arbitrary CVM multihoming is supported.'},
                          ]},
        'sections': sections, 'records': rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', type=Path, required=True)
    parser.add_argument('--security-guide', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'src/firewall/catalogue.json')
    parser.add_argument('--replace', action='store_true', help='Explicitly replace an existing imported catalogue')
    args = parser.parse_args()
    if args.output.exists() and not args.replace:
        parser.error('Output exists; use --replace after reviewing the new sources')
    result = import_catalogue(args.csv, args.security_guide)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=True, indent=2) + '\n', encoding='utf-8')
    print(f"Imported {len(result['records'])} entries across {len(result['sections'])} sections")


if __name__ == '__main__':
    main()
