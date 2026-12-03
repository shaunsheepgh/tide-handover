import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {buildWorkbook,workbookTables} from '../lib/xlsx.mjs';
import {seedState,total,balance} from '../lib/core.mjs';
test('Excel export has six valid OOXML sheets and dashboard matches balances',()=>{const s=seedState(),tables=workbookTables(s);assert.equal(tables.length,6);assert.equal(tables[0][1].find(r=>r[0]==='Items held by drivers')[1],s.drivers.reduce((n,d)=>n+total(balance(s,d.id)),0));const zip=unzipSync(buildWorkbook(s));assert.ok(zip['[Content_Types].xml']);assert.ok(zip['xl/worksheets/sheet6.xml']);assert.equal(strFromU8(zip['xl/workbook.xml']).match(/<sheet /g).length,6);});
test('untrusted text remains text rather than an Excel formula',()=>{const s=seedState();s.drivers[0].name='=HYPERLINK("https://x","<test>")';const zip=unzipSync(buildWorkbook(s));const driverSheet=strFromU8(zip['xl/worksheets/sheet2.xml']);assert.ok(driverSheet.includes('&lt;test&gt;'));assert.equal(driverSheet.includes('<f>'),false);assert.ok(driverSheet.includes('t="inlineStr"'));});
