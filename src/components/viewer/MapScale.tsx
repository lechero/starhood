import { describeRange, scaleName, sliderPosition, sliderRange } from '~/engine/map-scale';
import './map-scale.css';

export function MapScale(props: { name?: string; range: number; onChange: (range: number) => void }) {
  const position = () => sliderPosition(props.range);
  const level = () => props.name ?? scaleName(props.range);
  const label = () => level() + ' · ' + describeRange(props.range);
  return (
    <label class="map-scale">
      <span>{level()}</span>
      <input
        type="range"
        min="0"
        max="1000"
        step="1"
        value={Math.round(1000 * position())}
        aria-label="Map zoom"
        aria-valuetext={label()}
        title={label()}
        style={{ '--level': position() * 100 + '%' }}
        onInput={(e) => props.onChange(sliderRange(e.currentTarget.valueAsNumber / 1000))}
      />
      <output>{describeRange(props.range)}</output>
    </label>
  );
}
