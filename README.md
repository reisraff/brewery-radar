# 🍺 Brewery Radar  

**Brewery Radar** is an interactive web application designed for brewers and beer enthusiasts to visualize, compare, and calculate brewing parameters. It provides powerful tools for exploring hop and yeast profiles, density conversions, ABV calculations, beer color conversions, pitching rate estimations, and No-Chill bitterness calculations—all in one modern and responsive interface.

---

## ✨ Features  

### 🌿 Hop Radar  
- Compare **two hops side by side** (blue vs. magenta).  
- Radar chart for **aroma characteristics** (Tea, Citrus, Herbal, Floral, Fruity, etc.).  
- Chemical composition charts for:  
  - Alpha acids  
  - Beta acids  
  - Total essential oils  
- Aromatic compounds comparison (Myrcene, Humulene, Caryophyllene, Farnesene, Linalool, Geraniol, Polyphenols).  
- Quick filter by **name, country, or style**.

![Hop Radar](web-hop-radar.png)  

### 🍞 Yeast Radar  
- Compare **two yeast strains** simultaneously.  
- Fermentation profile radar chart (Fruity, Floral, Spicy, Phenolic, Ester, Clean, Complex, etc.).  
- Specification chart for **ABV tolerance and temperature range**.  
- Quick filter by **name, country, or type**.

![Yeast Radar](web-yest-radar.png)  

### ⚖️ Density Converter  
- Convert between **Plato/Brix** and **Specific Gravity (SG)** instantly.

![Density Converter](web-density-conversor.png)  

### 🍷 ABV Calculator  
- Supports **hydrometer** and **refractometer** methods.  
- Calculates:  
  - ABV (Alcohol by Volume)  
  - ABW (Alcohol by Weight)  
  - Apparent attenuation  
  - Real attenuation  
  - Calories per 100ml  
  - Carbohydrates per 100ml  
- Correction factor input supported.

![ABV Calculator](web-abc-calculator.png)  

### 🎨 Beer Color Converter  
- Convert between **Lovibond**, **SRM**, and **EBC** color scales.  
- Adjustable **beer transparency (turbidity)**.  
- Visual **beer glass rendering** with realistic foam and color tones.  
- Color ruler for quick reference.

![Beer Color Converter](web-color-conversor.png)  

### 🧪 Pitch Rate Calculator  
- Calculate recommended **yeast cells** and **packs** required.  
- Input parameters:  
  - Density type (Plato / Gravity)  
  - Original Gravity (OG)  
  - Volume (liters)  
  - Pitching rate (Ale or Lager, standard or high).

![Pitch Rate Calculator](web-pitch-rate-calculator.png)  

### 🌡️ No-Chill IBU Calculator
- Enter pre-boil volume and specific gravity, post-boil volume, and total boil time to estimate the concentrated post-boil OG.
- Add multiple hops by weight, actual alpha-acid percentage, and minutes remaining in the boil or elapsed after flameout (whirlpool/No-Chill).
- Model cooling with Newton’s law (ambient temperature, thermal half-life, duration), or enter actual time/temperature measurements with linear interpolation.
- Compare estimated IBU for instantaneous cooling against additional IBU from No-Chill; view the interactive cooling curve and each addition’s contribution.
- **Adjust timing (keep weight)**: preview the delayed addition time for each boil hop (before or after flameout) to match its estimated instantaneous-cooling IBU. The original recipe is not modified.
- **Adjust weight (keep timing)**: enter a target IBU to proportionally rescale all hop weights without changing their timing.

Open the tool directly with `index.html#no-chill` (available in PT, EN and ES).

#### Calculation method and assumptions

All volumes must be at the same reference temperature, excluding transfer losses. Assume linear evaporation during the boil and conservation of gravity points:

- `SG_post = 1 + (SG_pre - 1) × V_pre / V_post`.
- For each boil addition, compute the time-average gravity over its boil exposure using the linear volume curve. For cooling, use the estimated post-boil gravity.
- [Tinseth](https://www.realbeer.com/hops/research.html): `F(SG) = 1.65 × 0.000125^(SG - 1) / 4.15` and utilization at 100 °C is `F(SG) × (1 - exp(-0.04 × t))`, with time in minutes.
- For a modeled cooling curve, `T(t) = T_ambient + (T_initial - T_ambient) × 2^(-t / half_life)`. Measured profiles are interpolated between entered points, never extrapolated.
- The relative isomerization rate is `r(T) = exp[-11858 × (1/(T+273.15) - 1/373.15)]`, normalized to 100 °C using the kinetics from Malowicki & Shellhammer (2005), [DOI: 10.1021/jf0481296](https://doi.org/10.1021/jf0481296). Integrate it over the remaining cooling time for each addition, with trapezoids no wider than 0.5 min, to obtain equivalent minutes `E` at 100 °C.
- Let `b` be boil exposure time (zero for cooling additions), and `A = 1000 × grams × (alpha_acids_percent / 100) / V_post` be added alpha acids in mg/L. Then `IBU_boil = A × F(SG_avg) × (1 - exp(-0.04 × b))` and `IBU_extra = A × F(SG_post) × exp(-0.04 × b) × (1 - exp(-0.04 × E))`. This retains the boil phase’s utilization instead of counting it twice. Sum each addition.
- The reference assumes instantaneous cooling at flameout, so no post-flameout additions contribute to its IBU. Target weights are scaled by `target_IBU / estimated_total_IBU` when the total is positive.
- Timing compensation preserves the weight and alpha-acid percentage of each boil addition and solves for its new addition time by bisection, using the same evaporation and cooling model. The delay may vary by addition and may move late boil hops to after flameout. There is no fixed 15–20-minute offset. Already planned post-flameout additions remain unchanged and their estimated IBU is included separately in the adjusted total. A zero-minute boil addition has zero reference IBU, so the model may suggest the end of the cooling curve; this does not guarantee comparable aroma or flavor. The compensation is a model estimate, not an experimentally validated equivalence.

**Limitations:** this is an experimental hybrid model, not a laboratory-validated IBU measurement. Malowicki & Shellhammer used buffered samples at 90–130 °C; the lower-temperature behavior is extrapolated. Boiling is referenced to 100 °C, even when the actual boiling point differs. The model assumes available alpha acids remain in the wort and does not account for hop form, pH, trub/fermentation losses, iso-alpha-acid degradation, or nonuniform temperature. Removing hop solids does not necessarily remove dissolved acids. Large additions and slow cooling can give unrealistic predictions; calibrate against your brewery’s results.

#### Calculator tests

Run the pure calculation regression tests (Node.js 18+, no dependencies or build step):

```bash
node --test tests/no-chill.test.cjs
```

---

## 🛠️ Technologies  

- **HTML5 / CSS3 / JavaScript**  
- **Chart.js** for visualizations  
- **Responsive design** (mobile, tablet, desktop)  
- **Multilingual support**: Portuguese (PT), English (EN), Spanish (ES)  
- Custom brewing calculators and converters  

---

## 🚀 Getting Started  

### Clone the repository  
```bash
git clone https://github.com/your-username/brewery-radar.git
cd brewery-radar
```

### Run locally  
Simply open `index.html` in your browser. No build step required.  

### Deploy  
You can host it on:  
- GitHub Pages  
- Netlify  
- Vercel  
- Any static web server  

---

## 🌍 Internationalization  

- Switch between **PT / EN / ES** via the top-right language selector.  
- Easily extend translations by editing the `TRANSLATIONS` object inside the script.  

---

## 📧 Feedback  

⚠️ If any item is missing from the hop or yeast lists, or if you notice incorrect data, please send an email to **reisraff@gmail.com**.  

---

## 📜 License  

MIT License. Free to use and modify.  
