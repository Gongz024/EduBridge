import { useState } from "react";
import {
  DEFAULT_DISPLAY,
  TEXT_SIZES,
  loadDisplaySettings,
  saveDisplaySettings,
} from "../utils/displaySettings";
import "./ClassManagement.css";
import "./Settings.css";

const THEME_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match device" },
];

const TEXT_SIZE_OPTIONS = [
  { value: "small", label: "Small" },
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
  { value: "extra-large", label: "Extra large" },
];

function ChoiceGroup({ legend, name, options, value, onChange, renderLabel = (option) => option.label }) {
  return (
    <fieldset className="settings-choices">
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label className={option.value === value ? "settings-choice active" : "settings-choice"} key={option.value}>
            <input
              checked={option.value === value}
              name={name}
              onChange={() => onChange(option.value)}
              type="radio"
              value={option.value}
            />
            {renderLabel(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Display preferences are per-browser (localStorage), so they apply on the sign-in page too.
function Settings() {
  const [display, setDisplay] = useState(loadDisplaySettings);

  function update(changes) {
    const next = { ...display, ...changes };
    setDisplay(next);
    saveDisplaySettings(next);
  }

  return (
    <section className="management-page settings-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">ACCOUNT</p>
          <h1>Settings</h1>
          <p className="page-description">Adjust how EduBridge looks on this device.</p>
        </div>
      </header>

      <div className="management-card">
        <h2>Display</h2>
        <ChoiceGroup
          legend="Theme"
          name="theme"
          onChange={(theme) => update({ theme })}
          options={THEME_OPTIONS}
          value={display.theme}
        />
        <ChoiceGroup
          legend="Text size"
          name="textSize"
          onChange={(textSize) => update({ textSize })}
          options={TEXT_SIZE_OPTIONS}
          renderLabel={(option) => (
            <span style={{ fontSize: `${TEXT_SIZES[option.value]}px` }}>{option.label}</span>
          )}
          value={display.textSize}
        />
        <p className="settings-preview">
          Preview: Your child completed “Reading Together” and earned 10 points.
        </p>
        <button
          className="management-button management-button-secondary"
          disabled={display.theme === DEFAULT_DISPLAY.theme && display.textSize === DEFAULT_DISPLAY.textSize}
          onClick={() => update(DEFAULT_DISPLAY)}
          type="button"
        >
          Reset to defaults
        </button>
      </div>
    </section>
  );
}

export default Settings;
