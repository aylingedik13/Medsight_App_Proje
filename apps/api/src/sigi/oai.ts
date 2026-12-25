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
    </metadata>
  </record>
</OAI-PMH>`;

export function createMockOaiAdapter(xml = MOCK_XML): OaiAdapter {
  return {
    async listRecords() {
      return xml;
    },
  };
}

export function harvestOaiRecords(xml: string) {
  return parseOaiPmhRecords(xml);
}
