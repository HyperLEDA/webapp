import { describe, expect, it } from "vitest";

import {
  DEFAULT_VIZIER_ENDPOINT,
  parseVizierCatalogListing,
  parseVizierVotable,
  vizierCatalogId,
  vizierEndpoint,
  vizierTableId,
  vizierTablePageUrl,
  vizierUploadNote,
  VIZIER_ENDPOINTS,
} from "./parser";

const VOTABLE = `<?xml version="1.0" encoding="UTF-8"?>
<VOTABLE version="1.4">
<RESOURCE ID="yCat_51670031" name="J/AJ/167/31" type="results">
  <DESCRIPTION>Nearby galaxies within 50Mpc from NSA, LVG &amp; Leda (Ohlson+, 2024)</DESCRIPTION>
  <INFO name="cites" value="bibcode:2024AJ....167...31O">Article</INFO>
  <TABLE ID="J_AJ_167_31_table1" name="J/AJ/167/31/table1">
    <DESCRIPTION>NSA objects that do not match</DESCRIPTION>
    <FIELD name="recno" ucd="meta.record" datatype="int" width="8">
      <DESCRIPTION>Record number assigned by the VizieR team.</DESCRIPTION>
    </FIELD>
    <FIELD name="b/a" ucd="phys.angSize;arith.ratio" datatype="double" width="5" unit="deg">
      <DESCRIPTION>Axis ratio</DESCRIPTION>
    </FIELD>
    <FIELD name="Name" ucd="meta.id" datatype="char" arraysize="10*">
      <DESCRIPTION>Galaxy name</DESCRIPTION>
    </FIELD>
    <DATA><TABLEDATA>
      <TR><TD>1</TD><TD>0.52</TD><TD>M31</TD></TR>
      <TR><TD>2</TD><TD></TD><TD>M33</TD></TR>
      <TR><TD>3</TD><TD>0.81</TD><TD></TD></TR>
    </TABLEDATA></DATA>
  </TABLE>
  <INFO name="matches" value="3">matching records</INFO>
</RESOURCE>
</VOTABLE>
`;

const LISTING = `#RESOURCE=yCat_51670031
#Name: J/AJ/167/31
#Title: Nearby galaxies
#Table	yCat_51670031_1:
#Name: J/AJ/167/31/tablea1
#Title:
#INFO	nrows=15424	Number of rows of the table
#Table	yCat_51670031_2:
#Name: J/AJ/167/31/table1
#Title:
#INFO	nrows=1276	Number of rows of the table
`;

describe("parseVizierVotable", () => {
  it("reads schema, metadata, and rows", () => {
    const result = parseVizierVotable(VOTABLE);

    expect(result.catalogName).toBe("J/AJ/167/31");
    expect(result.tableName).toBe("J/AJ/167/31/table1");
    expect(result.description).toBe("NSA objects that do not match");
    expect(result.bibcode).toBe("2024AJ....167...31O");
    expect(result.nrows).toBe(3);
    expect(result.columnDescriptions).toEqual([
      {
        name: "recno",
        data_type: "integer",
        ucd: "meta.record",
        description: "Record number assigned by the VizieR team.",
      },
      {
        name: "b_a",
        data_type: "double",
        unit: "deg",
        ucd: "phys.angSize;arith.ratio",
        description: "Axis ratio",
      },
      {
        name: "Name",
        data_type: "string",
        ucd: "meta.id",
        description: "Galaxy name",
      },
    ]);
    expect(result.rows).toEqual([
      { recno: "1", b_a: "0.52", Name: "M31" },
      { recno: "2", b_a: "", Name: "M33" },
      { recno: "3", b_a: "0.81", Name: "" },
    ]);
  });

  it("truncates preview rows", () => {
    const result = parseVizierVotable(VOTABLE, { truncate: 2 });
    expect(result.rows.map((row) => row.recno)).toEqual(["1", "2"]);
  });

  it("surfaces VizieR lookup errors", () => {
    expect(() =>
      parseVizierVotable(
        `<VOTABLE><INFO ID="Error" name="Error" value="Table 'catalog' does not exist"/></VOTABLE>`,
      ),
    ).toThrow("Table 'catalog' does not exist");
  });
});

describe("parseVizierCatalogListing", () => {
  it("reads table names and row counts", () => {
    expect(parseVizierCatalogListing(LISTING)).toEqual([
      { name: "J/AJ/167/31/tablea1", nrows: 15424 },
      { name: "J/AJ/167/31/table1", nrows: 1276 },
    ]);
  });
});

describe("vizier identifiers", () => {
  it("uses the table id and derives the catalog", () => {
    expect(
      vizierTableId({
        tableName: "",
      }),
    ).toBe("");
    expect(
      vizierTableId({
        tableName: "J/AJ/167/31/table1",
      }),
    ).toBe("J/AJ/167/31/table1");
    expect(
      vizierCatalogId({
        catalogName: "",
        tableName: "J/AJ/167/31/table1",
      }),
    ).toBe("J/AJ/167/31");
  });

  it("defaults an empty endpoint and strips a trailing slash", () => {
    expect(VIZIER_ENDPOINTS[0].value).toBe(DEFAULT_VIZIER_ENDPOINT);
    expect(vizierEndpoint("")).toBe(DEFAULT_VIZIER_ENDPOINT);
    expect(vizierEndpoint("https://vizier.idia.ac.za/")).toBe(
      "https://vizier.idia.ac.za",
    );
  });

  it("builds a table page URL and upload note", () => {
    const config = {
      catalogName: "J/AJ/167/31",
      tableName: "J/AJ/167/31/table1",
      endpoint: DEFAULT_VIZIER_ENDPOINT,
    };
    expect(vizierTablePageUrl(config)).toBe(
      `${DEFAULT_VIZIER_ENDPOINT}/viz-bin/VizieR?-source=J/AJ/167/31/table1`,
    );
    expect(vizierUploadNote(config)).toBe(
      `Uploaded from Vizier table ${vizierTablePageUrl(config)}`,
    );
  });
});
