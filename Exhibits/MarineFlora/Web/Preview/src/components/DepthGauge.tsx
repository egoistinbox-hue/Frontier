interface Props {
  shallow: number;
  deep: number;
}

const DEEPEST = 80;
/** Square-root scale: most plants live in the first ten metres, where the light is. */
const place = (metres: number) => 16 + Math.sqrt(Math.max(0, metres) / DEEPEST) * 78;

export function depthText(shallow: number, deep: number) {
  const metres = (value: number) => `${Math.abs(value) < 1 && value !== 0 ? Math.abs(value).toFixed(1) : Math.abs(Math.round(value * 10) / 10)}`;
  if (deep <= 0) return `${metres(deep)} to ${metres(shallow)} m above low water`;
  if (shallow < 0) return `${metres(shallow)} m above low water to ${metres(deep)} m deep`;
  return `${metres(shallow)} to ${metres(deep)} m deep`;
}

export function DepthGauge({ shallow, deep }: Props) {
  const top = shallow < 0 ? 16 - Math.min(14, -shallow * 3.5) : place(shallow);
  const bottom = deep <= 0 ? 16 - Math.min(14, -deep * 3.5) : place(deep);
  return (
    <figure className="m-0 flex h-32 gap-3">
      <div className="relative w-14 shrink-0 overflow-hidden rounded-md" style={{ background: "linear-gradient(#cfe6da 0 16%, #5fc1bd 16%, #1d8390 38%, #0c4d61 68%, #052b3a)" }} aria-hidden="true">
        <span className="absolute inset-x-0 rounded-sm bg-kelp/95 transition-all duration-500" style={{ top: `${top}%`, height: `${Math.max(3, bottom - top)}%`, left: "36%", right: "36%" }} />
      </div>
      <div className="relative flex-1 text-[14.5px] tabular-nums text-mist">
        <span className="absolute -translate-y-1/2" style={{ top: "16%" }}>Low water</span>
        {[5, 20, 50].map((metres) => (
          <span key={metres} className="absolute -translate-y-1/2" style={{ top: `${place(metres)}%` }}>{metres} m</span>
        ))}
        <figcaption className="absolute bottom-0 right-0 w-24 text-right text-[16px] leading-tight text-foam">{depthText(shallow, deep)}</figcaption>
      </div>
    </figure>
  );
}
