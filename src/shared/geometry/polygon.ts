import { GeometryError } from './homography';
import { insideImage, type Point } from './point';

// 補正後の画像のpx。左上が原点で右が+x、下が+y。最後の辺は先頭の頂点に戻る。
export type PointInPolygonResult = 'inside' | 'boundary' | 'outside';

type GridPoint = { x: bigint; y: bigint };
type Ring = readonly GridPoint[];

// JSONで送る10進表記を基準にする。指数表記も含め、丸めずに共通の単位
// (10^-places px) にそろえる。外積・面積の符号や境界は整数で比較するため、
// 許容誤差は0px。画面の吸着距離や固定の最小面積は使わない。
function decimal(value: number) {
  if (!Number.isFinite(value)) throw new GeometryError('座標には有限の数値を指定してください');
  const [mantissa, exponent = '0'] = value.toString().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  return { digits: BigInt(whole + fraction), places: fraction.length - Number(exponent) };
}

function integerGrid(points: readonly Point[]) {
  let places = 0;
  const decimals = points.map((p) => {
    const x = decimal(p.x);
    const y = decimal(p.y);
    places = Math.max(places, x.places, y.places);
    return { x, y };
  });
  const scale = (v: ReturnType<typeof decimal>) => v.digits * 10n ** BigInt(places - v.places);
  return { places, points: decimals.map(({ x, y }) => ({ x: scale(x), y: scale(y) })) };
}

function requireVertices(vertices: readonly Point[]) {
  if (vertices.length < 3) throw new GeometryError('頂点を3つ以上選んでください');
}

const next = (ring: Ring, i: number) => ring[(i + 1) % ring.length];
const cross = (a: GridPoint, b: GridPoint, p: GridPoint) =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

function twiceArea(ring: Ring): bigint {
  let sum = 0n;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = next(ring, i);
    sum += a.x * b.y - a.y * b.x;
  }
  return sum < 0n ? -sum : sum;
}

/** 単純多角形の面積（px²）。自己交差は事前にcheckPolygonで除く。非有限の座標はエラー。 */
export function polygonArea(vertices: readonly Point[]): number {
  requireVertices(vertices);
  const { points, places } = integerGrid(vertices);
  const twice = twiceArea(points);
  // 2で割る代わりに5を掛けて小数点を1桁移し、最後の1回だけnumberに変換する。
  const area = Number(`${twice * 5n}e-${2 * places + 1}`);
  if (!Number.isFinite(area) || (area === 0 && twice !== 0n)) {
    throw new GeometryError('面積が数値で表せる範囲を超えています');
  }
  return area;
}

const between = (v: bigint, a: bigint, b: bigint) => a <= b ? a <= v && v <= b : b <= v && v <= a;
const inBox = (p: GridPoint, a: GridPoint, b: GridPoint) =>
  between(p.x, a.x, b.x) && between(p.y, a.y, b.y);
const opposite = (a: bigint, b: bigint) => (a < 0n && b > 0n) || (a > 0n && b < 0n);

function segmentRelation(a: GridPoint, b: GridPoint, c: GridPoint, d: GridPoint) {
  const abc = cross(a, b, c);
  const abd = cross(a, b, d);
  const cda = cross(c, d, a);
  const cdb = cross(c, d, b);
  if (opposite(abc, abd) && opposite(cda, cdb)) return 'cross';
  if ((abc === 0n && inBox(c, a, b)) || (abd === 0n && inBox(d, a, b)) ||
      (cda === 0n && inBox(a, c, d)) || (cdb === 0n && inBox(b, c, d))) return 'touch';
  return 'apart';
}

function intersectsItself(ring: Ring): boolean {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = next(ring, i);
    const c = next(ring, i + 1);
    // 隣り合う辺は共通の端点だけを許す。一直線でbがaとcの間なら折り返しではない。
    if (a.x === b.x && a.y === b.y) return true;
    if (cross(a, b, c) === 0n && !inBox(b, a, c)) return true;
    for (let j = i + 2; j < ring.length; j++) {
      if (i === 0 && j === ring.length - 1) continue;
      if (segmentRelation(a, b, ring[j], next(ring, j)) !== 'apart') return true;
    }
  }
  return false;
}

/** 3点以上の有限な頂点列で、自己交差、折り返し、長さ0の辺、非隣接辺の接触を調べる。 */
export function hasSelfIntersection(vertices: readonly Point[]): boolean {
  requireVertices(vertices);
  return intersectsItself(integerGrid(vertices).points);
}

/** 登録前の検証。画像の端を含む。頂点は指定順のまま使い、不正ならGeometryErrorを投げる。 */
export function checkPolygon(vertices: readonly Point[], width: number, height: number): void {
  requireVertices(vertices);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new GeometryError('図面の幅と高さには0より大きい数値を指定してください');
  }
  const seen = new Set<string>();
  for (const p of vertices) {
    if (!insideImage(p, width, height)) throw new GeometryError('頂点の座標が不正か、図面の外にあります');
    const key = `${p.x},${p.y}`;
    if (seen.has(key)) throw new GeometryError('頂点が重複しています');
    seen.add(key);
  }
  const { points } = integerGrid(vertices);
  if (twiceArea(points) === 0n) throw new GeometryError('多角形の面積が0です');
  if (intersectsItself(points)) throw new GeometryError('辺が交差しているか、重なっています');
}

/** 検証済みの多角形に対する1地点の判定。非有限の座標はエラー。 */
export function classifyPointInPolygon(point: Point, vertices: readonly Point[]): PointInPolygonResult {
  requireVertices(vertices);
  const { points } = integerGrid([point, ...vertices]);
  const [p, ...ring] = points;
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = next(ring, i);
    const side = cross(a, b, p);
    if (side === 0n && inBox(p, a, b)) return 'boundary';
    // 右向きの半直線。Yの小さい端だけを含め、交点が右側かを除算なしで調べる。
    if ((a.y > p.y) !== (b.y > p.y) && (side > 0n) === (b.y > a.y)) inside = !inside;
  }
  return inside ? 'inside' : 'outside';
}

function bounds(ring: Ring) {
  let { x: left, y: top } = ring[0];
  let right = left;
  let bottom = top;
  for (const { x, y } of ring) {
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return { left, right, top, bottom };
}

// 交点のxは分数のまま比較し、共有辺や非常に狭い区間での丸めを防ぐ。
type Fraction = { numerator: bigint; denominator: bigint };
const compare = (a: bigint, b: bigint) => a < b ? -1 : a > b ? 1 : 0;
const compareX = (a: Fraction, b: Fraction) =>
  compare(a.numerator * b.denominator, b.numerator * a.denominator);

function crossings(ring: Ring, twiceY: bigint): Fraction[] {
  const xs: Fraction[] = [];
  for (let i = 0; i < ring.length; i++) {
    let a = ring[i];
    let b = next(ring, i);
    if (a.y > b.y) [a, b] = [b, a];
    if (twiceY <= 2n * a.y || twiceY >= 2n * b.y) continue;
    const denominator = 2n * (b.y - a.y);
    xs.push({ numerator: a.x * denominator + (b.x - a.x) * (twiceY - 2n * a.y), denominator });
  }
  return xs.sort(compareX);
}

// 左から交点を2つずつ組にすると内部区間になる。端が一致するだけなら重複しない。
function intervalsOverlap(a: Fraction[], b: Fraction[]): boolean {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (compareX(a[i + 1], b[j]) <= 0) i += 2;
    else if (compareX(b[j + 1], a[i]) <= 0) j += 2;
    else return true;
  }
  return false;
}

/** 検証済みの2つの多角形が正の面積で重なるか。非有限の座標はエラー。 */
export function polygonsOverlap(first: readonly Point[], second: readonly Point[]): boolean {
  requireVertices(first);
  requireVertices(second);
  const { points } = integerGrid([...first, ...second]);
  const a = points.slice(0, first.length);
  const b = points.slice(first.length);
  const boxA = bounds(a);
  const boxB = bounds(b);
  if (boxA.right <= boxB.left || boxB.right <= boxA.left ||
      boxA.bottom <= boxB.top || boxB.bottom <= boxA.top) return false;

  // 辺の途中同士で横切れば、その近傍で内部が必ず重なる。交点の座標計算は不要。
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segmentRelation(a[i], next(a, i), b[j], next(b, j)) === 'cross') return true;
    }
  }
  // 横切りがなければ、頂点の高さの間では辺の左右順が変わらない。
  // 各帯の中央だけを走査する。中央のyは2倍のまま扱う。
  const ys = [...new Set(points.map((p) => p.y))].sort(compare);
  for (let i = 1; i < ys.length; i++) {
    const twiceY = ys[i - 1] + ys[i];
    if (intervalsOverlap(crossings(a, twiceY), crossings(b, twiceY))) return true;
  }
  return false;
}
