import { parseOaiPmhRecords } from '@medsight/shared';

export type OaiHarvestInput = {
  set?: string | undefined;
  from?: string | undefined;
  until?: string | undefined;
};

export type OaiAdapter = {
  listRecords: (input: OaiHarvestInput) => Promise<string>;
};

const MOCK_XML = `<?xml version="1.0"?>
<OAI-PMH>
  <record>
    <metadata>
      <dc:title>DergiPark açık kalp notu</dc:title>
      <dc:identifier>https://dergipark.org.tr/tr/pub/medsight/issue/1/heart</dc:identifier>
      <dc:identifier>doi:10.0000/dergipark.heart</dc:identifier>
      <dc:rights>cc-by</dc:rights>
      <dc:source>DergiPark</dc:source>
      <dc:date>2020-05-01</dc:date>
      <dc:description>Kalp dört odacıktan oluşur: sağ atriyum, sağ ventrikül, sol atriyum ve sol ventrikül.</dc:description>
      <setSpec>medsight</setSpec>
    </metadata>
  </record>
  <record>
    <metadata>
      <dc:title>Lisansı boş kayıt</dc:title>
      <dc:identifier>https://dergipark.org.tr/tr/pub/medsight/issue/1/meta</dc:identifier>
      <dc:identifier>doi:10.0000/dergipark.meta</dc:identifier>
      <dc:rights></dc:rights>
      <dc:source>DergiPark</dc:source>
      <dc:date>2021-01-01</dc:date>
      <dc:description>Bu tam metin lisans olmadığı için saklanmamalı.</dc:description>
      <setSpec>medsight</setSpec>
    </metadata>
  </record>
  <record>
    <metadata>
      <dc:title>NC lisanslı kayıt</dc:title>
      <dc:identifier>https://dergipark.org.tr/tr/pub/medsight/issue/1/nc</dc:identifier>
      <dc:identifier>doi:10.0000/dergipark.nc</dc:identifier>
      <dc:rights>cc-by-nc</dc:rights>
      <dc:source>DergiPark</dc:source>
      <dc:date>2020-08-01</dc:date>
      <dc:description>NC tam metin genel havuza girmemeli.</dc:description>
      <setSpec>medsight</setSpec>
    </metadata>
  </record>
</OAI-PMH>`;

export function createMockOaiAdapter(xml = MOCK_XML): OaiAdapter {
  return {
    async listRecords(input) {
      const records = parseOaiPmhRecords(xml).filter((record) => {
        if (input.set && record.set && record.set !== input.set) return false;
        if (input.from && record.date && record.date < input.from) return false;
        if (input.until && record.date && record.date > input.until) return false;
        return true;
      });
      const body = records
        .map(
          (record) => `<record><metadata>
      <dc:title>${record.title}</dc:title>
      <dc:identifier>${record.url}</dc:identifier>
      ${record.doi ? `<dc:identifier>doi:${record.doi}</dc:identifier>` : ''}
      <dc:rights>${record.license}</dc:rights>
      <dc:source>${record.journal}</dc:source>
      <dc:date>${record.date}</dc:date>
      ${record.fullText ? `<dc:description>${record.fullText}</dc:description>` : ''}
      ${record.set ? `<setSpec>${record.set}</setSpec>` : ''}
    </metadata></record>`,
        )
        .join('\n');
      return `<?xml version="1.0"?><OAI-PMH>${body}</OAI-PMH>`;
    },
  };
}

export function harvestOaiRecords(xml: string) {
  return parseOaiPmhRecords(xml);
}
