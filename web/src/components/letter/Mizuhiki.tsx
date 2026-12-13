/**
 * A simplified mizuhiki cord: two strands running around the folded letter,
 * gathered into a quiet knot. Drawn with pathLength=1 so CSS can tie / untie it.
 */
const PATHS = {
  cordTop: 'M160 0 V96',
  cordBottom: 'M160 104 V200',
  loopLeft: 'M160 100 C141 80 108 82 108 100 C108 118 141 120 160 100',
  loopRight: 'M160 100 C179 80 212 82 212 100 C212 118 179 120 160 100',
  tailLeft: 'M158 102 C152 118 146 132 138 146',
  tailRight: 'M162 102 C168 118 174 132 182 146',
}

export function MizuhikiCords() {
  return (
    <g className="mz" aria-hidden="true">
      {Object.entries(PATHS).map(([k, d]) => (
        <g key={k} className={`mz-part mz-${k}`}>
          <path d={d} pathLength={1} className="mz-strand" />
          <path d={d} pathLength={1} className="mz-gap" />
          <path d={d} pathLength={1} className="mz-core" />
        </g>
      ))}
      <ellipse cx="160" cy="100" rx="5.5" ry="7" className="mz-knot" />
    </g>
  )
}
