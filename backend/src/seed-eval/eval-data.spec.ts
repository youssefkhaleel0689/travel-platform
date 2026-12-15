import { inflateSync } from 'node:zlib';
import { EMPTY_ROUTE, FLIGHTS, unknownPlaces, usedPlaces } from './eval-data';
import { drawJpeg, drawPng } from './eval-images';

describe('seed:eval data', () => {
  it('uses only airports and cities of the official dataset', () => {
    expect(unknownPlaces()).toEqual([]);
    expect(usedPlaces().airports).not.toContain('FRA');
  });

  it('reports a place that the dataset does not have', () => {
    expect(unknownPlaces({ airports: [], cities: [] })).toEqual(
      expect.arrayContaining(['CAI', 'cairo']),
    );
  });

  it('flies nothing on the EMPTY route', () => {
    expect(
      FLIGHTS.filter(
        (f) => f.from === EMPTY_ROUTE.from && f.to === EMPTY_ROUTE.to,
      ),
    ).toEqual([]);
  });

  it('draws a complete PNG and JPEG', () => {
    const png = drawPng(0);
    const idat = png.indexOf('IDAT');
    const length = png.readUInt32BE(idat - 4);
    const rows = inflateSync(png.subarray(idat + 4, idat + 4 + length));
    expect(rows).toHaveLength(640 * (1 + 960 * 3));

    const jpeg = drawJpeg(0);
    expect(jpeg.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(jpeg.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
  });
});
