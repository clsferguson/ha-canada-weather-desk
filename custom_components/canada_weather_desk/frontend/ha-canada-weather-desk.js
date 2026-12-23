/* Canada Weather Desk — Home Assistant dashboard card for Environment Canada. */
const CARD_VERSION = 'dev'; // Stamped in published release assets.
/* HA's EC integration publishes the known code groups. Unassigned codes remain
   explicitly unknown rather than guessing a precipitation type. */
const EC_ICONS = Object.freeze(Object.assign(
  Object.fromEntries(Array.from({length:100},(_,i)=>[String(i).padStart(2,'0'),{icon:'weather-cloudy',label:'Unknown',isDay:i<30}])),
  ...[
    [[0,1],'weather-sunny','Clear',true], [[2,3,4,5,22],'weather-partly-cloudy','Partly cloudy',true],
    [[10],'weather-cloudy','Cloudy',true], [[6,9,11,12,28],'weather-rainy','Rain',true],
    [[13],'weather-pouring','Heavy rain',true], [[7,14,15,27],'weather-snowy-rainy','Mixed precipitation',true],
    [[8,16,17,18,25,26],'weather-snowy','Snow',true], [[19,46,47],'weather-lightning-rainy','Thunderstorms',true],
    [[20,21,23,24,44],'weather-fog','Fog',true], [[43],'weather-windy','Windy',true],
    [[30,31],'weather-night','Clear',false], [[32,33,34,35],'weather-night-partly-cloudy','Partly cloudy',false],
    [[36],'weather-rainy','Rain',false], [[37],'weather-snowy-rainy','Mixed precipitation',false],
    [[38,40],'weather-snowy','Snow',false], [[39],'weather-lightning-rainy','Thunderstorms',false]
  ].map(([codes,icon,label,isDay])=>Object.fromEntries(codes.map(i=>[String(i).padStart(2,'0'),{icon,label,isDay}])))
));
const WMO = {
  0:['weather-sunny','Clear'],1:['weather-partly-cloudy','Mainly clear'],2:['weather-partly-cloudy','Partly cloudy'],3:['weather-cloudy','Overcast'],
  45:['weather-fog','Fog'],48:['weather-fog','Rime fog'],51:['weather-pouring','Light drizzle'],53:['weather-pouring','Drizzle'],55:['weather-pouring','Dense drizzle'],56:['weather-snowy-rainy','Light freezing drizzle'],57:['weather-snowy-rainy','Freezing drizzle'],
  61:['weather-rainy','Light rain'],63:['weather-rainy','Rain'],65:['weather-pouring','Heavy rain'],66:['weather-snowy-rainy','Light freezing rain'],67:['weather-snowy-rainy','Freezing rain'],71:['weather-snowy','Light snow'],73:['weather-snowy','Snow'],75:['weather-snowy-heavy','Heavy snow'],77:['weather-snowy','Snow grains'],80:['weather-rainy','Light showers'],81:['weather-pouring','Showers'],82:['weather-pouring','Heavy showers'],85:['weather-snowy','Snow showers'],86:['weather-snowy-heavy','Heavy snow showers'],95:['weather-lightning-rainy','Thunderstorm'],96:['weather-lightning-rainy','Thunderstorm with hail'],99:['weather-lightning-rainy','Thunderstorm with heavy hail']
};
const CONDITIONS = {'clear-night':['weather-night','Clear'],sunny:['weather-sunny','Sunny'],'partlycloudy':['weather-partly-cloudy','Partly cloudy'],cloudy:['weather-cloudy','Cloudy'],fog:['weather-fog','Fog'],hail:['weather-hail','Hail'],lightning:['weather-lightning','Lightning'],'lightning-rainy':['weather-lightning-rainy','Thunderstorms'],pouring:['weather-pouring','Heavy rain'],rainy:['weather-rainy','Rain'],snowy:['weather-snowy','Snow'],'snowy-rainy':['weather-snowy-rainy','Sleet'],windy:['weather-windy','Windy'],'windy-variant':['weather-windy-variant','Windy and cloudy'],exceptional:['alert','Exceptional weather']};
const EMPTY = '—';
const n = v => v === null || v === undefined || v === '' || typeof v === 'boolean' || !Number.isFinite(Number(v)) ? null : Number(v);
const first = (...values) => values.find(v => v !== null && v !== undefined && v !== '' && !['unknown','unavailable','none'].includes(String(v).toLowerCase()));
const num = (v, suffix = '', decimals = 0) => n(v) === null ? EMPTY : `${Number(v).toFixed(decimals)}${suffix}`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (name, extra = '') => `<ha-icon icon="mdi:${esc(name)}" ${extra}></ha-icon>`;
const cond = (state, code, day = true) => {
  const found = CONDITIONS[state] || WMO[n(code)] || ['weather-cloudy','Unknown'];
  if (!day && (n(code) === 0 || n(code) === 1) && !CONDITIONS[state]) return ['weather-night', found[1]];
  return found;
};
const ecCondition = (text, code) => {
  const entry=(n(code)===null?null:EC_ICONS[String(code).padStart(2,'0')]) || {icon:'weather-cloudy',label:'Unknown',isDay:true};
  const phrase=validText(text).toLowerCase();
  let mapped=null;
  if (/thunder|lightning/.test(phrase)) mapped='weather-lightning-rainy';
  else if (/freezing|ice pellets|sleet|rain and snow|snow and rain/.test(phrase)) mapped='weather-snowy-rainy';
  else if (/snow|flurr/.test(phrase)) mapped='weather-snowy';
  else if (/rain|shower|drizzle/.test(phrase)) mapped='weather-rainy';
  else if (/fog|mist/.test(phrase)) mapped='weather-fog';
  else if (/mainly cloudy/.test(phrase) && /partly-cloudy/.test(entry.icon)) mapped=entry.icon;
  else if (/mainly cloudy|overcast|cloudy/.test(phrase) && !/partly/.test(phrase)) mapped='weather-cloudy';
  else if (/partly|few clouds|mix of sun|mainly clear/.test(phrase)) mapped=entry.isDay?'weather-partly-cloudy':'weather-night-partly-cloudy';
  else if (/clear|sunny/.test(phrase)) mapped=entry.isDay?'weather-sunny':'weather-night';
  return [mapped || entry.icon,validText(text) || entry.label];
};
const compass = bearing => { const v=n(bearing); return v === null ? (typeof bearing === 'string' && /^[a-z]{1,3}$/i.test(bearing) ? bearing.toUpperCase() : EMPTY) : ['N','NE','E','SE','S','SW','W','NW'][Math.round(((v % 360 + 360) % 360) / 45) % 8]; };
const validText = v => first(v) === undefined ? '' : String(v);
const dayKey = (value, tz) => { try { const d = new Date(value); if (!Number.isFinite(d.getTime())) return ''; const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value])); const key=`${parts.year}-${parts.month}-${parts.day}`; return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : ''; } catch (_) { return ''; } };
const localDay = (value, tz) => /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? String(value) : dayKey(value,tz);
const units = (v, unit, type) => { const x=n(v); if (x===null) return null; const u=String(unit || '').toLowerCase(); if(type==='temp') return u.includes('°f') || u==='f' ? (x-32)*5/9 : x; if(type==='wind') return u.includes('mph') ? x*1.609344 : u.includes('m/s') ? x*3.6 : u.includes('kn') ? x*1.852 : x; if(type==='pressure') return u==='pa' ? x/100 : u==='kpa' ? x*10 : u.includes('inhg') ? x*33.8639 : x; if(type==='distance') return u==='mi' || u.includes('mile') ? x*1.609344 : u==='m' ? x/1000 : x; return x; };


const HOUR_WIDTH = 72;
const hourFormat = new Map();
const compassDegrees = value => {
  const degrees=n(value);
  if(degrees!==null) return (degrees%360+360)%360;
  const index=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'].indexOf(String(value??'').trim().toUpperCase());
  return index<0?null:index*22.5;
};
const TEMPERATURE_STOPS=[[-32,[164,108,246]],[-18,[127,123,249]],[-8,[88,149,255]],[-3,[68,186,250]],[0,[86,222,212]],[4,[155,220,124]],[12,[222,211,100]],[22,[255,173,80]],[32,[249,100,113]]];
const temperatureColor = value => {
  const stops=TEMPERATURE_STOPS;
  const i=stops.findIndex(([temp])=>value<=temp);
  if(i<=0) return 'rgb('+stops[i===0?0:stops.length-1][1].join(',')+')';
  const [a,from]=stops[i-1], [b,to]=stops[i];
  return 'rgb('+from.map((channel,j)=>Math.round(channel+(to[j]-channel)*(value-a)/(b-a))).join(',')+')';
};

const weatherIcon = (name,label, size='hourly') => {
  const sun=name==='weather-sunny'||name==='weather-partly-cloudy';
  const moon=name==='weather-night'||name==='weather-night-partly-cloudy';
  const wind=name==='weather-windy';
  const cloud=!(name==='weather-sunny'||name==='weather-night'||wind||name==='alert');
  const snow=/snow|hail/.test(name), rain=/rain|pour/.test(name), lightning=/lightning/.test(name), fog=/fog/.test(name);
  const sky=sun?'<span class="sky sun"></span>':moon?'<span class="sky moon"></span>':'';
  return `<span class="wx-icon wx-${size} ${cloud?'with-cloud':''} ${rain||snow||lightning||fog?'with-weather':''}" role="img" aria-label="${esc(label)}" title="${esc(label)}">${sky}${cloud?'<span class="cloud-back"></span><span class="cloud-front"></span>':''}${rain?icon('water','class="wx-mark rain"'):''}${snow?icon('snowflake','class="wx-mark snow"'):''}${lightning?icon('lightning-bolt','class="wx-mark lightning"'):''}${fog?icon('weather-fog','class="wx-mark fog"'):''}${wind?icon('weather-windy','class="wx-standalone wind"'):''}${name==='alert'?icon('alert','class="wx-standalone warning"'):''}</span>`;
};
const ecAmount = point => {
  const amount=n(point?.amount);
  return amount!==null&&amount>=0?amount:null;
};
const aqRisk = value => value===null?'Unavailable':value<=3?'Low risk':value<=6?'Moderate risk':value<=10?'High risk':'Very high risk';

const WFC_CSS=`

      :host{display:block;color:var(--primary-text-color,#202733);font-family:var(--paper-font-body1_-_font-family,inherit);font-variant-numeric:tabular-nums}*{box-sizing:border-box}ha-card{display:block;overflow:hidden;background:var(--ha-card-background,var(--card-background-color,var(--paper-card-background,#fff)));color:var(--ha-card-color,var(--primary-text-color,#202733));border-radius:var(--ha-card-border-radius,12px)}ha-icon{--mdc-icon-size:24px;display:inline-flex} .notice,.fetch-error,.empty{padding:20px;color:var(--secondary-text-color,#67717d)} .fetch-error{padding:10px 20px;color:var(--error-color,#c33)}
      /* Alert and current conditions */
      .alert{display:flex;align-items:center;gap:9px;padding:11px 20px;color:#352500;background:#f4d46a;font-size:14px}.alert.watch{background:#f4a445;color:#392000}.alert.warning{background:#bc3038;color:#fff}.alert ha-icon{--mdc-icon-size:20px;flex:none}.hero{padding:22px 22px 18px}.eyebrow{font-size:11px;letter-spacing:.11em;font-weight:700;color:var(--secondary-text-color,#67717d)}.hero-main{display:flex;align-items:center;justify-content:space-between;gap:10px}.temperature{font-size:clamp(56px,12vw,78px);font-weight:350;line-height:1.04;letter-spacing:-.06em}.hero-icon ha-icon{--mdc-icon-size:76px;color:var(--primary-color,#5294e2)}.condition{font-size:19px;font-weight:650;margin-top:2px}.highlow,.normal{font-size:14px;margin-top:8px}.normal,.highlow span{color:var(--secondary-text-color,#67717d)}.outlook{font-size:14px;line-height:1.5;margin:18px 0 0}.outlook b{margin-right:5px}.metrics,.detail-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 12px;margin-top:22px}.metric{min-width:0;display:flex;flex-direction:column;gap:5px}.metric>span,.metric small{color:var(--secondary-text-color,#67717d);font-size:11px}.metric strong{font-size:14px;font-weight:650;overflow-wrap:anywhere}.metric strong small{font-size:11px;color:inherit}.good{color:var(--success-color,#168545)}.moderate{color:var(--warning-color,#ad7a00)}.poor{color:var(--error-color,#c2432b)}
      /* Hourly strip */
      .section{border-top:1px solid var(--divider-color,rgba(128,128,128,.2));padding:17px 0 14px}.section h2{font-size:16px;margin:0 22px 12px;font-weight:700}.hours-fade{position:relative}.hours-fade:after{content:'';position:absolute;right:0;top:0;bottom:0;width:18px;pointer-events:none;background:linear-gradient(to right,transparent,var(--ha-card-background,var(--card-background-color,#fff)))}.hours{display:flex;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;-webkit-overflow-scrolling:touch;padding:0 18px 8px;gap:4px}.hour{min-width:70px;text-align:center;display:flex;align-items:center;flex-direction:column;gap:9px;padding:10px 5px;border-radius:10px;font-size:12px;white-space:nowrap}.hour.now{background:var(--secondary-background-color,rgba(128,128,128,.12))}.hour ha-icon{--mdc-icon-size:29px;color:var(--primary-color,#5294e2)}.hour strong{font-size:17px}.hour small{color:var(--primary-color,#5294e2);font-size:11px}.hour small ha-icon{--mdc-icon-size:12px;vertical-align:middle}
      /* Daily accordion */
      .daily{padding-bottom:0}.day{border-top:1px solid var(--divider-color,rgba(128,128,128,.18))}.day-row{width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;display:grid;grid-template-columns:minmax(78px,1fr) minmax(90px,1.3fr) minmax(125px,1.2fr) 18px;align-items:center;gap:10px;padding:13px 22px;cursor:pointer}.day-row:focus-visible{outline:2px solid var(--primary-color,#5294e2);outline-offset:-3px}.day-name{display:flex;flex-direction:column;font-size:14px}.day-name small{color:var(--secondary-text-color,#67717d);margin-top:3px}.day-condition{display:flex;align-items:center;gap:8px;min-width:0;font-size:13px}.day-condition ha-icon{flex:none;color:var(--primary-color,#5294e2)}.day-condition span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.range{display:grid;grid-template-columns:35px 1fr 35px;gap:6px;align-items:center;font-size:13px;text-align:center}.range>span:first-child{color:var(--secondary-text-color,#67717d)}.track{height:5px;background:var(--divider-color,rgba(128,128,128,.2));border-radius:9px;position:relative}.track i{position:absolute;top:0;height:100%;border-radius:9px;background:linear-gradient(90deg,#62b9e8,#f4b451)}.chevron{--mdc-icon-size:18px;color:var(--secondary-text-color,#67717d)}.detail-wrap{display:grid;grid-template-rows:0fr;transition:grid-template-rows .22s ease}.detail-wrap.expanded{grid-template-rows:1fr}.detail-inner{overflow:hidden;padding:0 22px}.detail-inner p{font-size:14px;line-height:1.5;margin:8px 0}.detail-grid{grid-template-columns:repeat(3,minmax(0,1fr));margin:12px 0 20px}.attribution{border-top:1px solid var(--divider-color,rgba(128,128,128,.18));padding:12px 22px;color:var(--secondary-text-color,#67717d);font-size:11px}.skeleton{height:85px;margin:0 22px;border-radius:8px;background:linear-gradient(90deg,transparent,rgba(128,128,128,.18),transparent);background-size:200% 100%;animation:shimmer 1.5s infinite}@keyframes shimmer{to{background-position:-200% 0}}@media(max-width:450px){.hero{padding:18px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.day-row{grid-template-columns:minmax(65px,1fr) minmax(36px,.5fr) minmax(110px,1.3fr) 15px;gap:5px;padding:12px 16px}.day-condition span{display:none}.range{grid-template-columns:30px 1fr 30px;gap:3px}.detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(prefers-reduced-motion:reduce){.detail-wrap{transition:none}.skeleton{animation:none}}
      .midnight{border-left:1px solid var(--divider-color,rgba(128,128,128,.35));border-radius:0}.day-icons{display:flex;align-items:end;flex:none}.day-icons .night-icon{--mdc-icon-size:16px;margin-left:-4px}.period{padding:12px 0;border-bottom:1px solid var(--divider-color,rgba(128,128,128,.18));font-size:13px}.period:last-child{border:0}.period b{display:flex;align-items:center;gap:6px}.period span{display:block;color:var(--secondary-text-color,#67717d);margin-top:5px}.alert a{color:inherit;text-decoration:underline}.hour small{white-space:nowrap}
      @media(max-width:450px){.day-row{grid-template-columns:minmax(58px,.7fr) minmax(70px,1fr) minmax(100px,1.1fr) 15px}.day-condition>span:last-child{display:block}.day-condition .day-icons{display:flex}.day-condition{gap:3px;font-size:11px}.day-icons ha-icon{--mdc-icon-size:20px}.day-icons .night-icon{--mdc-icon-size:13px}}
      .refresh{color:var(--primary-color,#5294e2);background:none;border:0;font:inherit;text-decoration:underline;cursor:pointer;padding:0;margin-right:5px}.precip-outlook{padding:14px 22px 0;font-size:14px;line-height:1.5;white-space:normal;overflow-wrap:anywhere}.eyebrow,.alert span,.condition,.outlook{white-space:normal;overflow-wrap:anywhere}.hours{display:block;touch-action:pan-x pan-y;overscroll-behavior-x:contain}.hour-content{width:max-content}.hour-cells{display:flex;gap:0}.hour{width:64px;min-width:64px;flex:0 0 64px}.hour-chart{display:block;overflow:visible;touch-action:pan-x pan-y}.hour-chart text{font-size:10px;fill:var(--secondary-text-color,#67717d)}.chart-midnight{stroke:var(--divider-color,#888);stroke-dasharray:3 3}.chart-bar{fill:var(--primary-color,#5294e2);opacity:.32}.chart-line{fill:none;stroke:var(--primary-color,#5294e2);stroke-width:2.5;stroke-linejoin:round}.chart-dot{fill:var(--primary-color,#5294e2)}.hour-chart .chart-now{font-weight:700;fill:var(--primary-text-color,#202733)}
    

      .hours{scrollbar-width:none;cursor:grab;user-select:none;padding:0 18px 3px}
      .hours::-webkit-scrollbar{display:none}.hours.dragging{cursor:grabbing}.hours:focus-visible{outline:2px solid var(--primary-color);outline-offset:-2px}
      .hour{flex:0 0 72px;width:72px;min-width:72px;gap:3px;padding:5px 2px;border-right:1px dashed color-mix(in srgb,var(--secondary-text-color) 23%,transparent);border-radius:0}
      .hour.midnight{border-left:0}.hour-time{font-weight:700}.hour-date{color:var(--secondary-text-color);min-height:15px;font-size:10px}
      .hour-cells.footer .hour{min-height:71px;gap:5px;padding-top:4px}.hour-cells.footer .hour>span:first-child{font-size:11px;min-height:15px;color:var(--secondary-text-color)}
      .hour-cells.footer .hour>small{color:var(--secondary-text-color)}.hour-chart .hour-grid{stroke:var(--secondary-text-color);stroke-opacity:.25;stroke-dasharray:3 4}
      .hour-chart .temp-label{font-size:11px;font-weight:700;fill:var(--primary-text-color)}
      .hour-chart .precip-baseline{stroke:var(--divider-color)}.hour-chart .precip-amount{fill:#56aee7;opacity:.7}
      .wind-cell{display:flex;align-items:center;gap:4px;height:25px}.wind-speed{border:1.5px solid var(--wind-color);border-radius:50%;display:grid;place-items:center;min-width:25px;min-height:25px;font-weight:700}.wind-arrow{display:inline-block;color:var(--wind-color);font-size:15px}
      .day-condition>span:last-child{overflow:visible;white-space:normal;line-height:1.35;overflow-wrap:anywhere}
      @container ecwx (max-width:410px){.day-row{grid-template-columns:minmax(62px,.8fr) minmax(110px,1.8fr) 76px 15px;padding-inline:13px;gap:5px}.range{grid-template-columns:25px 1fr 25px;gap:2px}}
      ha-card{container:ecwx / inline-size}
      button.metric{border:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer;padding:0;border-radius:6px}.metric[data-popup] strong{text-decoration:underline dotted;text-underline-offset:3px}.metric[data-popup]:hover strong{color:var(--primary-color)}button.metric:focus-visible,.popup button:focus-visible,.popup a:focus-visible{outline:2px solid var(--primary-color);outline-offset:4px}
      .popup{width:min(94vw,900px);max-width:none;max-height:90dvh;color:var(--primary-text-color);background:var(--card-background-color,#fff);border:1px solid var(--divider-color);border-radius:16px;padding:0;box-shadow:0 16px 50px #0006}
      .popup::backdrop{background:#0009}.popup-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--card-background-color,#fff);padding:14px 18px;border-bottom:1px solid var(--divider-color)}.popup h2{margin:0;font-size:20px}
      .popup button{background:var(--secondary-background-color,transparent);color:inherit;border:1px solid var(--divider-color);border-radius:8px;padding:7px 11px;font:inherit;cursor:pointer}.popup-tabs{display:flex;gap:8px;padding:13px 18px 0}.popup-tabs button[aria-pressed=true]{border-color:var(--primary-color);color:var(--primary-color)}
      .popup-body{padding:14px 18px 18px}.popup-body iframe{display:block;width:100%;height:min(65dvh,620px);border:0}.popup-body a{color:var(--primary-color)}.popup-body>p:first-child{margin-top:0}


      .wx-icon{--wx-size:36px;position:relative;display:inline-block;flex:none;width:var(--wx-size);height:var(--wx-size);vertical-align:middle}
      .wx-icon.wx-hero{--wx-size:clamp(72px,14vw,104px)}.wx-icon.wx-daily{--wx-size:32px}.wx-icon.wx-night{--wx-size:19px;margin-left:-3px}.wx-icon.wx-period-icon{--wx-size:24px}
      .wx-icon .sky,.wx-icon .cloud-front,.wx-icon .cloud-back,.wx-icon .wx-mark,.wx-icon .wx-standalone{position:absolute;display:block}
      .wx-icon .sky{width:57%;height:57%;left:22%;top:18%;border-radius:50%}
      .wx-icon .sun{background:radial-gradient(circle at 32% 25%,#fff6b2,#ffdf6e 55%,#f9ac43);box-shadow:0 0 .35em #ffca5250}
      .wx-icon .moon{background:linear-gradient(145deg,#e2e9ff,#a7baff);mask:radial-gradient(circle at 69% 25%,transparent 46%,#000 49%)}
      .wx-icon.with-cloud .sky{width:52%;height:52%;left:45%;top:8%}
      .wx-icon .cloud-back,.wx-icon .cloud-front{border-radius:999px;background:linear-gradient(160deg,#f8fbff 20%,#ccd8e8 95%);color:#e2eaf4;width:77%;height:36%;left:5%;bottom:23%}
      .wx-icon .cloud-back{width:58%;height:29%;left:39%;bottom:34%;background:linear-gradient(#c5d3e6,#879ab5);color:#aabbd0}
      .wx-icon .cloud-front:before,.wx-icon .cloud-front:after,.wx-icon .cloud-back:before{content:'';position:absolute;border-radius:50%;background:inherit}
      .wx-icon .cloud-front:before{width:48%;height:112%;left:14%;bottom:28%}
      .wx-icon .cloud-front:after{width:34%;height:76%;left:49%;bottom:37%}
      .wx-icon .cloud-back:before{width:51%;height:111%;left:19%;bottom:28%}
      .wx-icon .wx-mark{--mdc-icon-size:calc(var(--wx-size) * .39);bottom:0;left:28%;color:#8dd8ff}
      .wx-icon .rain{left:20%;color:#58baf2}.wx-icon .snow{left:42%;color:#d3f0ff}.wx-icon .lightning{left:51%;color:#ffce62}.wx-icon .fog{left:34%;color:#b5c7d9}
      .wx-icon .wx-standalone{--mdc-icon-size:calc(var(--wx-size) * .77);left:10%;top:10%;color:#80c8e7}.wx-icon .warning{color:#ffc268}
      .hero-icon .wx-icon ha-icon,.day-condition .wx-icon ha-icon{color:inherit}
      .wx-icon .wx-mark.rain{color:#58baf2}.wx-icon .wx-mark.snow{color:#d3f0ff}.wx-icon .wx-mark.lightning{color:#ffce62}.wx-icon .wx-mark.fog{color:#b5c7d9}
      .hour-chart .temp-node{stroke:var(--card-background-color);stroke-width:1}
      .hour-cells.footer .hour{min-height:82px}.wind-cell{width:38px;height:38px;position:relative;display:grid;place-items:center}
      .wind-speed{min-width:31px;min-height:31px;border:2px solid var(--wind-color);background:color-mix(in srgb,var(--wind-color) 21%,var(--card-background-color,#202831));font-size:12px;font-weight:750;color:var(--primary-text-color)}
      .wind-arrow{position:absolute;inset:0;pointer-events:none;color:var(--wind-color)}
      .wind-arrow ha-icon{position:absolute;top:-4px;left:13px;--mdc-icon-size:12px;line-height:1;filter:drop-shadow(0 1px 1px #0008)}
      .popup-body.rose{background:radial-gradient(ellipse at 50% 32%,#254b62,#162835 60%,#101a25);--primary-text-color:#edf6ff;--secondary-text-color:#b9d4e6;--ha-card-background:transparent;--card-background-color:transparent;--ha-card-border-width:0px}
      .popup-body.rose windrose-card{display:block;max-width:760px;margin:auto}
      .aqhi-reading{display:flex;align-items:center;gap:12px;padding:6px 0 14px}.aqhi-reading>strong{font-size:30px;color:var(--aq-color);line-height:1}.aqhi-reading span{display:block;color:var(--secondary-text-color)}
      .pollen-forecast-table{width:100%;text-align:center;border-spacing:0 6px}
      .pollen-frame{width:100%;height:min(66dvh,620px);border:1px solid var(--divider-color);border-radius:10px;background:white}

      .popup{position:fixed;width:min(1120px,calc(100vw - 30px),83vw);max-height:calc(100dvh - 28px);max-width:none;margin:auto;padding:0;border:9px solid color-mix(in srgb,var(--card-background-color,#20242b) 76%,var(--primary-text-color,#c9d1db) 24%);border-radius:23px;background:var(--card-background-color,#20242b);box-shadow:0 18px 65px #0008}
      .popup::backdrop{background:#000b}.popup-sun{width:min(880px,calc(100vw - 30px))}
      .popup-dismiss{position:absolute;z-index:3;top:10px;right:10px;opacity:0;pointer-events:none}.popup-dismiss:focus-visible{opacity:1;pointer-events:auto}
      .popup-body{padding:0;min-width:0;overflow:hidden;border-radius:13px}.popup-pollen .popup-body{padding:16px}
      .popup-body iframe{height:min(65dvh,590px)}
      .popup-tabs{position:absolute;z-index:2;bottom:16px;right:16px;display:flex;gap:3px;padding:3px;border-radius:999px;background:#141b23eb;border:1px solid #c5d6e441;box-shadow:0 5px 16px #0006}
      .popup-tabs button{border:0;border-radius:999px;background:transparent;color:#e7eff6;padding:6px 11px;font-size:12px}.popup-tabs button[aria-pressed=true]{background:#ddecf7;color:#122333}
      .popup-body.rose{background:linear-gradient(105deg,#0c1724a6,#152c3990),var(--rose-photo,none) center / cover no-repeat,#1a2b39;padding:12px 15px 46px;--primary-text-color:#fff;--secondary-text-color:#e2ebf2;--ha-card-background:transparent;--card-background-color:transparent;--ha-card-border-width:0px;--ha-card-box-shadow:none}
      .popup-body.rose windrose-card{max-width:min(680px,65dvh);margin:auto}
      .rose-readings{display:flex;justify-content:space-between;gap:12px;margin:1px auto 9px;max-width:660px;font-size:12px;color:#e9f4fb;text-shadow:0 1px 3px #0008}.rose-readings span{display:grid;gap:2px}.rose-readings span:last-child{text-align:right}.rose-readings strong{font-size:17px;font-weight:700;color:#fff}
      .popup-aqhi .popup-body{background:color-mix(in srgb,var(--card-background-color,#21252a) 95%,var(--primary-text-color) 5%);padding:5px 8px;--ha-card-background:transparent;--ha-card-box-shadow:none;--ha-card-border-width:0}
      .popup-sun horizon-card,.popup-aqhi statistics-graph-chart-card{display:block;--ha-card-border-width:0;--ha-card-box-shadow:none}
      .hour-cells.footer .hour{min-height:85px}.wind-cell{width:37px;height:37px}
      .wind-speed{border-width:1.8px;min-width:30px;min-height:30px;background:radial-gradient(circle at 48% 35%,color-mix(in srgb,var(--wind-color) 30%,var(--ha-card-background,#1c242f)),color-mix(in srgb,var(--wind-color) 8%,var(--ha-card-background,#1c242f)));box-shadow:inset 0 0 0 2px #17212d50}
      .wind-arrow::before{content:'';position:absolute;left:13.5px;top:0;width:10px;height:9px;background:currentColor;clip-path:polygon(50% 0,100% 100%,50% 75%,0 100%)}
      @media(max-width:600px){.popup{width:calc(100vw - 24px);border-width:6px;border-radius:16px}.popup-tabs{right:9px;bottom:9px}.popup-body.rose{padding:8px 6px 43px}}

      .popup{--wx-frame-height:min(83dvh,1100px);width:min(94vw,1800px);height:var(--wx-frame-height);max-height:calc(100dvh - 24px)}
      .popup[open]{display:grid;grid-template-rows:minmax(0,1fr)}
      .popup-body{height:100%;overflow:auto}
      .popup-wind .popup-body:not(.rose),.popup-radar .popup-body{overflow:hidden}
      .popup-wind .popup-body iframe{height:100%}
      .popup-body.rose{display:flex;flex-direction:column;justify-content:center;padding:12px 16px 52px}
      .popup-body.rose windrose-card{width:100%;max-width:min(980px,calc(var(--wx-frame-height) - 118px));margin:0 auto}
      .rose-readings{width:min(100%,760px)}
      .rose-credit{position:absolute;bottom:18px;left:20px;color:#e3ecf3;font-size:10px;text-shadow:0 1px 3px #000}
      .popup-sun{width:min(94vw,880px);height:fit-content}
      .popup-sun[open]{display:block}
      .popup-sun .popup-body{height:auto;overflow:visible;padding:12px}
      .popup-sun horizon-card{width:100%;height:auto}
      .popup-aqhi,.popup-aqhi .popup-body{scrollbar-width:none}
      .popup-aqhi .popup-body{padding:12px}
      .popup-aqhi .air-note{color:var(--secondary-text-color);margin:4px 13px 0;font-size:11px;text-align:right}
      .popup-pollen .popup-body{box-sizing:border-box}
      .popup-pollen .popup-body:has(> .pollen-frame){display:flex;flex-direction:column}
      .popup-pollen .pollen-frame{flex:1 1 auto;height:0;min-height:0;box-sizing:border-box}
      @media(max-width:600px){.popup{--wx-frame-height:80dvh;width:calc(100vw - 18px)}.popup-sun .popup-body,.popup-aqhi .popup-body{padding:7px}.popup-body.rose{padding:8px 6px 45px}}
    `;

class WeatherForecastCard extends HTMLElement {
  constructor() { super(); this.attachShadow({mode:'open'}); this._open = null; this._data = null; this._ec = null; this._ecNarrative = null; this._alerts = null; this._loading = false; this._error = false; this._timer = null; this._abort = null; this._request = 0; this._lastFetch = 0; this._lastEntityUpdate = null; this._pendingRefresh = false; }
  static getStubConfig(hass) {
    const weather=Object.values(hass?.states??{}).filter(state=>state.entity_id.startsWith('weather.'));
    const entity=weather.find(state=>/Environment Canada/i.test(state.attributes?.attribution??''))??weather[0];
    return {weather_entity:entity?.entity_id??'weather.forecast_home',sun_entity:'sun.sun',aqhi_label:'AQHI',forecast_days:7,hourly_hours:24,use_ec_action:true,pop_threshold:40,show_chart:true};
  }
  _timezone() {
    return this._config.timezone??this._hass?.config?.time_zone??Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  _displayCoordinates() {
    return {
      lat:n(this._config.lat)??n(this._hass?.config?.latitude),
      lon:n(this._config.lon)??n(this._hass?.config?.longitude)
    };
  }
  static getConfigElement() { return document.createElement('canada-weather-desk-editor'); }
  setConfig(config) {
    if (!config || typeof config.weather_entity !== 'string' || !config.weather_entity.trim()) throw new Error('weather_entity is required');
    const c={...WeatherForecastCard.getStubConfig(),...config};
    if ((c.lat!=null||c.lon!=null)&&(n(c.lat)===null||n(c.lon)===null||Math.abs(Number(c.lat))>90||Math.abs(Number(c.lon))>180)) throw new Error('Set both lat and lon to valid coordinates');
    try { new Intl.DateTimeFormat('en',{timeZone:c.timezone}); } catch (_) { throw new Error('Invalid timezone'); }
    c.forecast_days=Math.max(1,Math.min(15,Math.trunc(n(c.forecast_days) ?? 7))); c.hourly_hours=Math.max(1,Math.min(168,Math.trunc(n(c.hourly_hours) ?? 24))); c.pop_threshold=Math.max(0,Math.min(100,n(c.pop_threshold) ?? 40));
    this._resetPollenVisibility();
    this._config=c; this._checkPollenVisibility(); this._precip=null; this._openPrecip=null; this._openWind=null; this._openCurrentWind=null; this._data=null; this._ec=null; this._ecNarrative=null; this._alerts=null; this._lastFetch=0; this._lastEntityUpdate=null; this._error=false; this._abort?.abort(); this._request++; this._pendingRefresh=this._loading; clearTimeout(this._timer); this._render(); if(this.isConnected && !this._loading) this._refresh();
  }
  set hass(hass) { const prev=this._hass, c=this._config; this._hass=hass; this._checkPollenVisibility(); if(this._popupCard) this._popupCard.hass=this._chartHass(hass); const changed=Object.entries(c || {}).some(([key,id])=>key.endsWith('_entity') && typeof id==='string' && prev?.states?.[id]!==hass?.states?.[id]); if(changed && hass?.states?.[c?.weather_entity] && this.isConnected && !this._loading && (!this._lastFetch || Date.now()-this._lastFetch>=600000)) this._refresh(); this._render(); }
  connectedCallback() { this._checkPollenVisibility(); this._render(); this._refresh(); }
  disconnectedCallback() { this._resetPollenVisibility(); clearTimeout(this._timer); this._timer=null; this._abort?.abort(); this._request++; this._pendingRefresh=this._loading; }
  getCardSize() { return 9; }
  _state(id) { const s=this._hass?.states?.[id]; return first(s?.state); }
  _sensor(id, type, fallbackUnit) { const s=this._hass?.states?.[id]; return units(first(s?.state),s?.attributes?.unit_of_measurement || fallbackUnit,type); }
  async _refresh(force=false) {
    if (!this.isConnected || !this._config || !this._hass?.states?.[this._config.weather_entity]) return;
    if (this._loading) { if(force) this._pendingRefresh=true; return; }
    if (!force && !this._error && this._lastFetch && Date.now()-this._lastFetch<600000) { this._schedule(600000-(Date.now()-this._lastFetch)); return; }
    const controller=new AbortController(), request=++this._request, c=this._config;
    this._abort=controller; this._loading=true; this._error=false; this._render();
    try {
      // callService arguments 4–6: target, notifyOnError=false, returnResponse=true.
      // A 15 s cap keeps a never-settling service call from wedging _loading.
      const call=(service,payload)=>Promise.race([Promise.resolve().then(()=>this._hass.callService('environment_canada',service,payload,undefined,false,true)).then(result=>result?.response ?? result),new Promise((_,reject)=>setTimeout(reject,15000))]).catch(()=>null);

      const fetchForecast=async (params)=>{
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(7000)]);
        const response=await fetch(`https://api.open-meteo.com/v1/forecast?${params}`,{signal});
        if(!response.ok) throw new Error('Open-Meteo forecast unavailable');
        return response.json();
      };
      const coords=n(c.lat)===null||n(c.lon)===null?null:{latitude:String(c.lat),longitude:String(c.lon)};
      const precipitation=c.use_ec_action!==false&&c.alerts_config_entry_id?call('get_precipitation_forecast',{
        config_entry_id:c.alerts_config_entry_id,past_minutes:0,future_minutes:0,hourly_hours:Math.min(c.hourly_hours,48)
      }):Promise.resolve(null);
      const [result,alerts]=await Promise.all([
        c.use_ec_action!==false?call('get_forecasts',{entity_id:c.weather_entity}):Promise.resolve(null),
        c.alerts_config_entry_id?call('get_alerts',{config_entry_id:c.alerts_config_entry_id}):Promise.resolve(null)
      ]);
      if(request!==this._request) return;
      const forecast=result?.[c.weather_entity], start=Math.floor(Date.now()/3600000)*3600000;
      const hasEc=Array.isArray(forecast?.daily_forecast) && forecast.daily_forecast.some(x=>x && localDay(x.timestamp,this._timezone())>=dayKey(Date.now(),this._timezone()) && ['high','low'].includes(x.temperature_class)) && Array.isArray(forecast?.hourly_forecast) && forecast.hourly_forecast.some(x=>x && Number.isFinite(Date.parse(x.timestamp)) && Date.parse(x.timestamp)>=start && n(x.temperature)!==null);
      let data=null, openPrecip=null, openWind=null, openCurrentWind=null, ecPrecip=null;
      if(hasEc){
        const response=await Promise.race([precipitation,new Promise(resolve=>setTimeout(()=>resolve(null),4500))]);
        ecPrecip=new Map((Array.isArray(response?.hourly)?response.hourly:[]).map(x=>[Date.parse(x.timestamp),ecAmount(x)]));
        const hours=forecast.hourly_forecast.filter(x=>Date.parse(x?.timestamp)>=start).slice(0,c.hourly_hours);
        const needPrecip=hours.some(x=>ecPrecip.get(Date.parse(x.timestamp))==null);
        if(coords){
          // Use the same Open-Meteo Best Match model for current and hourly wind.
          // Fetch wind and any missing precipitation in one request.
          const windFields='wind_speed_10m,wind_direction_10m,wind_gusts_10m';
          const fields=[needPrecip?'precipitation':null,windFields].filter(Boolean);
          const params=new URLSearchParams({...coords,timezone:'GMT',timeformat:'unixtime',wind_speed_unit:'kmh',forecast_days:String(Math.max(2,Math.ceil(c.hourly_hours/24)+1)),hourly:fields.join(','),current:windFields});
          try {
            const body=await fetchForecast(params), h=body.hourly;
            // Open-Meteo accumulates over the preceding hour. Associate each
            // amount with the hour that starts one hour before its timestamp.
            if(needPrecip) openPrecip=new Map((h?.time??[]).map((time,i)=>[(time-3600)*1000,n(h.precipitation?.[i])]));
            openWind=new Map((h?.time??[]).map((time,i)=>[time*1000,{speed:n(h.wind_speed_10m?.[i]),bearing:n(h.wind_direction_10m?.[i]),gust:n(h.wind_gusts_10m?.[i])}]));
            openCurrentWind=body.current??null;
          } catch (_) { /* Environment Canada remains usable if Open-Meteo is unavailable */ }
        }
      } else if(coords) {
        const params=new URLSearchParams({...coords,timezone:this._timezone(),forecast_days:String(Math.min(16,c.forecast_days+1)),temperature_unit:'celsius',wind_speed_unit:'kmh',hourly:'temperature_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day',current:'wind_speed_10m,wind_direction_10m,wind_gusts_10m',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'});
        try {
          const body=await fetchForecast(params);
          if(Array.isArray(body?.daily?.time)&&body.daily.time.length&&Array.isArray(body?.hourly?.time)&&body.hourly.time.length) data=body;
          openCurrentWind=body.current??null;
        } catch (_) { /* fallback error is shown in the card */ }
      }
      if(request!==this._request) return;
      this._precip=ecPrecip;
      this._openPrecip=openPrecip;
      this._openWind=openWind;
      this._openCurrentWind=openCurrentWind;
      this._ec=hasEc?forecast:null; this._ecNarrative=Array.isArray(forecast?.daily_forecast)?forecast.daily_forecast:null; this._alerts=alerts; this._data=data; this._lastFetch=Date.now(); this._error=!hasEc&&!data;
    } finally {
      this._loading=false; this._abort=null;
      if(this._pendingRefresh) { this._pendingRefresh=false; if(this.isConnected) this._refresh(true); }
      else if(this.isConnected && request===this._request) { this._schedule(this._error?60000:600000); this._render(); }
    }
  }
  _schedule(ms) { clearTimeout(this._timer); if(this.isConnected) this._timer=setTimeout(()=>{ if(this._loading) return; const age=Date.now()-this._lastFetch; if(!this._lastFetch || this._error || age>=600000) this._refresh(); else this._schedule(600000-age); },Math.max(1000,ms)); }
  _model() {
    const c=this._config, e=this._hass.states[c.weather_entity], a=e?.attributes || {}, data=this._data || {}, h=data.hourly || {}, d=data.daily || {}, current={}, tz=this._timezone();
    const today=dayKey(Date.now(),tz);
    const nowLocal=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
    const parts=Object.fromEntries(nowLocal.map(x=>[x.type,x.value])); const hourKey=`${parts.year}-${parts.month}-${parts.day}T${parts.hour}`;
    const hi=Array.isArray(h.time) ? Math.max(0,h.time.findIndex(x=>String(x).slice(0,13)===hourKey)) : 0;
    const openHours=(h.time || []).map((time,i)=>({time,local:true,code:h.weather_code?.[i],day:h.is_day?.[i]!==0,temp:h.temperature_2m?.[i],pop:h.precipitation_probability?.[i],precip:n(h.precipitation?.[i+1]),precipSource:n(h.precipitation?.[i+1])===null?null:'Open-Meteo',wind:h.wind_speed_10m?.[i],bearing:h.wind_direction_10m?.[i],gust:h.wind_gusts_10m?.[i],windSource:'Open-Meteo',isNow:String(time).slice(0,13)===hourKey})).filter(x=>String(x.time).slice(0,13)>=hourKey).slice(0,c.hourly_hours);

    const openDays=(d.time || []).map((time,i)=>({time,code:d.weather_code?.[i],high:d.temperature_2m_max?.[i],low:d.temperature_2m_min?.[i],precip:d.precipitation_sum?.[i],pop:d.precipitation_probability_max?.[i],wind:d.wind_speed_10m_max?.[i],gust:d.wind_gusts_10m_max?.[i],bearing:d.wind_direction_10m_dominant?.[i],uv:d.uv_index_max?.[i],feelHigh:d.apparent_temperature_max?.[i],feelLow:d.apparent_temperature_min?.[i]})).filter(x=>x.time>=today);

    const ecPeriods=Array.isArray(this._ec?.daily_forecast) ? this._ec.daily_forecast.filter(x=>x && localDay(x.timestamp,tz)) : [];
    const baseDate=new Date(`${today}T12:00:00Z`);
    const ecDays=ecPeriods.length && Number.isFinite(baseDate.getTime()) ? Array.from({length:c.forecast_days},(_,i)=>{
      const date=new Date(baseDate.getTime()); date.setUTCDate(date.getUTCDate()+i); const time=date.toISOString().slice(0,10);
      const entries=ecPeriods.filter(x=>localDay(x.timestamp,tz)===time); const day=entries.find(x=>x.temperature_class==='high'),night=entries.find(x=>x.temperature_class==='low');
      const probs=entries.map(x=>n(x.precip_probability)).filter(x=>x!==null);
      // Use the observed high only after the forecast day's local noon midpoint.
      return {time,ec:true,day:day || null,night:night || null,iconCode:first(day?.icon_code,night?.icon_code),high:first(n(day?.temperature),i===0 && Number(parts.hour)>=12?this._sensor(c.high_entity,'temp','°C'):null) ?? null,low:n(night?.temperature),pop:probs.length?Math.max(...probs):null,text:[validText(day?.text_summary).trim(),validText(night?.text_summary).trim()].filter(Boolean).join(' ')};
    }) : [];
    const start=Math.floor(Date.now()/3600000)*3600000;
    const ecHours=Array.isArray(this._ec?.hourly_forecast) ? this._ec.hourly_forecast.filter(x=>x && Number.isFinite(Date.parse(x.timestamp)) && Date.parse(x.timestamp)>=start).sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp)).map(x=>{
      const time=Date.parse(x.timestamp);
      const ec=this._precip?.get(time), fallback=this._openPrecip?.get(time), modeled=this._openWind?.get(time), useModel=n(modeled?.speed)!==null;
      return {ec:true,time:x.timestamp,isNow:time<=Date.now() && time+3600000>Date.now(),condition:x.condition,iconCode:x.icon_code,temp:x.temperature,pop:x.precip_probability,wind:useModel?modeled.speed:x.wind_speed,bearing:useModel?modeled.bearing:x.wind_direction,gust:useModel?modeled.gust:null,windSource:useModel?'Open-Meteo':'Environment Canada',preciseBearing:!useModel&&c.precise_wind===true?modeled?.bearing:null,precip:ec??fallback??null,precipSource:ec!=null?'Environment Canada':fallback!=null?'Open-Meteo':null};
    }) : [];

    const days=(this._ec?ecDays:openDays).slice(0,c.forecast_days); const hours=(this._ec?ecHours:openHours).slice(0,c.hourly_hours);
    const ha=(key,type,unit)=>units(a[key],a[unit],type);
    const available = !['unknown','unavailable'].includes(e.state);
    const modelWind=this._openCurrentWind, useModelWind=n(modelWind?.wind_speed_10m)!==null;
    return {e,a,days,hours,today,current,hi,h,available,high:first(days[0]?.high,this._sensor(c.high_entity,'temp','°C')),low:first(days[0]?.time===today?days[0]?.low:null,this._sensor(c.low_entity,'temp','°C')), temp:first(available?ha('temperature','temp','temperature_unit'):null,current.temperature_2m), humidity:first(available?n(a.humidity):null,current.relative_humidity_2m),pressure:first(available?ha('pressure','pressure','pressure_unit'):null,current.pressure_msl),wind:useModelWind?n(modelWind.wind_speed_10m):(available?ha('wind_speed','wind','wind_speed_unit'):null),gust:useModelWind?n(modelWind.wind_gusts_10m):(available?ha('wind_gust_speed','wind','wind_speed_unit'):null),bearing:useModelWind?n(modelWind.wind_direction_10m):(available?a.wind_bearing:null),windSource:useModelWind?'Open-Meteo':'Environment Canada',uv:first(this._sensor(c.uv_index_entity),available?a.uv_index:null),visibility:first(this._sensor(c.visibility_entity,'distance','km'),available?units(a.visibility,a.visibility_unit,'distance'):null),dew:first(this._sensor(c.dew_point_entity,'temp','°C'),available?ha('dew_point','temp','temperature_unit'):null),pop:first(available?a.precipitation_probability:null,ecHours[0]?.pop,h.precipitation_probability?.[hi]),feels:first(this._sensor(c.wind_chill_entity,'temp','°C'),available?ha('apparent_temperature','temp','temperature_unit'):null,current.apparent_temperature),dailySource:this._ec?'Environment Canada':'Open-Meteo',hourlySource:this._ec?'Environment Canada':'Open-Meteo'};
  }
  _metric(label,value,sub='') { return `<div class="metric"><span>${esc(label)}</span><strong>${esc(value)}</strong>${sub?`<small>${esc(sub)}</small>`:''}</div>`; }
  _alert(id,level,label) {
    const s=this._hass?.states?.[id], count=n(s?.state); if(count===null || count<=0) return '';
    const a=s?.attributes || {}; const candidate=Object.entries(a).find(([key,value])=>/headline|title|alert/i.test(key) && (typeof value==='string' || Array.isArray(value)));
    let text=candidate?.[1]; if(Array.isArray(text)) text=text.map(x=>typeof x==='string'?x:first(x?.headline,x?.title)).filter(Boolean).join('; ');
    const url=String(this._config.alerts_url || ''); const link=/^https?:\/\//i.test(url)?` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Details</a>`:'';
    return `<div class="alert ${level}" role="status">${icon('alert-circle')}<span><b>${esc(label)} (${count})</b>${text?`: ${esc(text)}`:''}${link}</span></div>`;
  }
  _serviceAlerts() {
    if (!this._alerts || typeof this._alerts!=='object') return '';
    return ['warnings','watches','advisories','statements'].flatMap(group=>{const id=({warnings:this._config.warnings_entity,watches:this._config.watches_entity,advisories:this._config.advisory_entity,statements:this._config.statements_entity})[group]; const count=n(this._hass?.states?.[id]?.state); if(count!==null && count<=0) return []; return Array.isArray(this._alerts[group])?this._alerts[group].map(item=>({item,group})):[];}).map(({item,group})=>{
      const obj=item && typeof item==='object'?item:{headline:typeof item==='string'?item:''};
      const severity=String(first(obj.severity,obj.urgency,group) || '').toLowerCase();
      const level=/extreme|severe|warning/.test(severity)?'warning':/watch/.test(severity)?'watch':'advisory';
      const headline=validText(first(obj.headline,obj.title,obj.event,obj.name,group)); const description=validText(first(obj.description,obj.body,obj.message)).slice(0,240);
      const expiry=first(obj.expiration,obj.expires,obj.expiry,obj.expires_at,obj.end); let expiryText='';
      if(expiry && Number.isFinite(Date.parse(expiry))) expiryText=new Intl.DateTimeFormat('en-CA',{timeZone:this._timezone(),month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(expiry));
      return `<div class="alert ${level}" role="status">${icon('alert-circle')}<span><b>${esc(headline)}</b>${description?` · ${esc(description)}`:''}${expiryText?` · Expires ${esc(expiryText)}`:''}</span></div>`;
    }).join('');
  }
  _outlook(model) {
    if (!this._ec) { const today=this._ecNarrative?.find(x=>localDay(x?.timestamp,this._timezone())===model.today && validText(x?.text_summary)); const text=validText(today?.text_summary); const excerpt=text.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim() || text; return excerpt?`Environment Canada outlook: ${excerpt}`:''; }
    const hours=model.hours.filter(x=>x.ec && Number.isFinite(Date.parse(x.time)));
    const spells=[]; let current=null;
    for(const x of hours) {
      const time=Date.parse(x.time), pop=n(x.pop);
      if(pop===null || pop<this._config.pop_threshold) { current=null; continue; }
      if(!current || time-current.last!==3600000) { current={start:time,last:time,max:pop}; spells.push(current); }
      else { current.last=time; current.max=Math.max(current.max,pop); }
    }
    if(spells.length) {
      const format=t=>new Intl.DateTimeFormat('en-CA',{timeZone:this._timezone(),hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
      return spells.map(s=>`Chance of precipitation around ${format(s.start)}–${format(s.last+3600000)} (up to ${Math.round(s.max)}%)`).join('; ')+'.';
    }
    const text=validText(model.days[0]?.day?.text_summary || model.days[0]?.night?.text_summary);
    return text.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim() || text;
  }

  _hourly(model) {
    const hours=model.hours;
    if(!hours.length) return this._loading?'<div class="skeleton"></div>':'<div class="empty">Hourly forecast unavailable</div>';
    const tz=this._timezone();
    if(!hourFormat.has(tz)) hourFormat.set(tz,new Intl.DateTimeFormat('en-CA',{timeZone:tz,hour:'2-digit',hourCycle:'h23'}));
    let previousDay='';
    const header=hours.map(x=>{
      const date=x.local?x.time.slice(0,10):localDay(x.time,tz);
      const startsDay=date!==previousDay;
      previousDay=date;
      const hour=x.local?Number(x.time.slice(11,13)):Number(hourFormat.get(tz).format(new Date(x.time)));
      const day=startsDay&&date?new Intl.DateTimeFormat('en-CA',{weekday:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'';
      const label=x.isNow?'Now':`${hour%12||12} ${hour<12?'AM':'PM'}`;
      const weather=x.ec?ecCondition(x.condition,x.iconCode):cond(x.condition,x.code,x.day);
      return `<div class="hour ${x.isNow?'now':''}"><span class="hour-date">${esc(day)}</span><span class="hour-time">${esc(label)}</span>${weatherIcon(...weather)}</div>`;
    }).join('');
    const footer=hours.map(x=>{
      const speed=n(x.wind), supplemental=n(x.bearing)===null&&n(x.preciseBearing)!==null;
      const from=supplemental?x.preciseBearing:x.bearing;
      const bearing=compassDegrees(from);
      const direction=typeof from==='string'&&n(from)===null?compass(from):bearing===null?EMPTY:['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(bearing/22.5)%16];
      const windColor=speed===null?'':speed<15?'#69c5ef':speed<25?'#b4d77c':speed<35?'#f3c46b':speed<50?'#ef9368':'#ef7279';
      const title=speed===null?'':`Wind ${num(speed)} km/h${direction===EMPTY?'':' from '+direction}${n(from)===null?'':' '+num(Math.round(bearing)%360,'°')}${n(x.gust)===null?'':`, gusts ${num(x.gust)} km/h`}${x.windSource?` · ${x.windSource}`:''}${supplemental?' (direction: Open-Meteo)':''}`;
      const wind=speed===null?'':`<div class="wind-cell" style="--wind-color:${windColor}" title="${esc(title)}" role="img" aria-label="${esc(title)}"><span class="wind-speed">${num(speed)}</span>${bearing===null?'':`<span class="wind-arrow" style="transform:rotate(${(bearing+180)%360}deg)"></span>`}</div>`;
      const amount=n(x.precip), pop=n(x.pop), amountText=amount===null?EMPTY:amount===0?'0 mm':amount<.1?'<0.1 mm':num(amount,' mm',1);
      return `<div class="hour ${x.isNow?'now':''}"><span title="${amount===null?'Hourly precipitation amount unavailable':esc((x.precipSource||model.hourlySource)+' precipitation amount')}">${this._config.show_chart===false?num(x.temp,'°')+' · ':''}${esc(amountText)}</span><small aria-label="${pop===null?'Precipitation chance unavailable':num(pop,'%')+' chance of precipitation'}">${pop===null?EMPTY:num(pop,'%')}</small>${wind}</div>`;
    }).join('');
    return `<div class="hours-fade"><div class="hours" tabindex="0" aria-label="Hourly forecast, scroll horizontally"><div class="hour-content"><div class="hour-cells">${header}</div>${this._chart(hours)}<div class="hour-cells footer">${footer}</div></div></div></div>`;
  }

  _chart(hours) {
    if(this._config.show_chart===false) return '';
    const width=hours.length*HOUR_WIDTH;
    const values=hours.map(x=>n(x.temp));
    const temps=values.filter(t=>t!==null);
    const low=temps.length?Math.min(...temps):0, high=temps.length?Math.max(...temps):0;
    const spread=Math.max(high-low,10);
    const min=Math.floor(low-Math.max(spread*.1,1)), max=Math.ceil(high+Math.max(spread*.2,2));
    const top=17, baseline=111;
    const position=t=>(t-min)/(max-min);
    const yFor=t=>baseline-position(t)*(baseline-top);
    const peak=Math.max(1,...hours.map(x=>n(x.precip)??0));
    const grid=[], bars=[], points=[], path=[];
    const stops=[min,...TEMPERATURE_STOPS.map(([t])=>t).filter(t=>t>min&&t<max),max];
    const colorStops=stops.map(t=>`<stop offset="${position(t)}" stop-color="${temperatureColor(t)}"/>`).join('');
    const coords=values.map((temp,i)=>temp===null?null:{x:(i+.5)*HOUR_WIDTH,y:yFor(temp)});
    // Harmonic mean tangents flatten at peaks and troughs so the curve stays
    // within the forecast values, including when two consecutive hours tie.
    const tangent=(before,point,after)=>{
      if(!before||!after) return 0;
      const a=point.y-before.y, b=after.y-point.y;
      return a*b<=0?0:2*a*b/(a+b);
    };
    hours.forEach((hour,i)=>{
      const edge=(i+1)*HOUR_WIDTH-1, cx=(i+.5)*HOUR_WIDTH;
      grid.push(`<line class="hour-grid" x1="${edge}" x2="${edge}" y1="0" y2="${baseline}"/>`);
      const p=n(hour.precip);
      if(p!==null&&p>0){
        const h=Math.max(2,30*p/peak);
        bars.push(`<rect class="precip-amount" x="${cx-12}" y="${baseline-h}" width="24" height="${h}" rx="2"><title>${num(p,' mm',2)}</title></rect>`);
      }
      const point=coords[i], previous=coords[i-1], next=coords[i+1];
      if(!point) return;
      if(previous){
        const offset=HOUR_WIDTH/3;
        const a=tangent(coords[i-2],previous,point)/3, b=tangent(previous,point,next)/3;
        path.push(`C ${previous.x+offset} ${previous.y+a} ${point.x-offset} ${point.y-b} ${point.x} ${point.y}`);
      } else {
        path.push(i===0?`M 0 ${point.y} H ${point.x}`:`M ${point.x} ${point.y}`);
      }
      if(i===hours.length-1) path.push(`H ${width}`);
      const color=temperatureColor(values[i]);
      points.push(`<circle cx="${point.x}" cy="${point.y}" r="3.6" fill="${color}" class="temp-node"/><text class="temp-label" x="${point.x}" y="${point.y-11}" text-anchor="middle">${num(values[i],'°')}</text>`);
    });
    return `<svg class="hour-chart" width="${width}" height="114" viewBox="0 0 ${width} 114" role="img" aria-label="Hourly temperature and precipitation amount in millimetres"><defs><linearGradient id="hour-temperature" gradientUnits="userSpaceOnUse" x1="0" y1="${baseline}" x2="0" y2="${top}">${colorStops}</linearGradient></defs>${grid.join('')}<path class="precip-baseline" d="M 0 ${baseline} H ${width}"/>${bars.join('')}<path d="${path.join(' ')}" fill="none" stroke="url(#hour-temperature)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${points.join('')}</svg>`;
  }
  _bindHourDrag(strip) {
    let drag;
    strip.addEventListener('pointerdown',event=>{
      if(event.pointerType!=='mouse'||event.button!==0) return;
      drag={id:event.pointerId,x:event.clientX,scroll:strip.scrollLeft};
      strip.focus({preventScroll:true});
      strip.setPointerCapture(event.pointerId);
    });
    strip.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId) return;
      if(Math.abs(event.clientX-drag.x)>3) strip.classList.add('dragging');
      if(strip.classList.contains('dragging')) strip.scrollLeft=drag.scroll+drag.x-event.clientX;
    });
    const end=()=>{drag=null;strip.classList.remove('dragging');};
    strip.addEventListener('pointercancel',end);
    strip.addEventListener('lostpointercapture',end);
    strip.addEventListener('pointerup',end);
    strip.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      if(event.key==='Home') strip.scrollLeft=0;
      else if(event.key==='End') strip.scrollLeft=strip.scrollWidth;
      else strip.scrollLeft+=event.key==='ArrowLeft'?-HOUR_WIDTH:HOUR_WIDTH;
    });
  }

  _popupMetric(key,label,value,sub='',risk='') {
    return `<button type="button" class="metric" data-popup="${key}" aria-haspopup="dialog"><span>${esc(label)}</span><strong class="${risk}">${esc(value)}</strong>${sub?`<small>${esc(sub)}</small>`:''}</button>`;
  }
  _openPopup(key) {
    const titles={wind:'Wind',sun:'Sun and moon',radar:'Precipitation radar',aqhi:'Air quality',pollen:'Pollen'};
    const dialog=document.createElement('dialog');
    dialog.className=`popup popup-${key}`;
    dialog.setAttribute('aria-label',titles[key]);
    dialog.innerHTML=`<button type="button" class="popup-dismiss" data-close aria-label="Close" autofocus>Close</button><div class="popup-body"></div>${key==='wind'?'<div class="popup-tabs" role="group" aria-label="Wind display"><button type="button" data-wind="map" aria-pressed="true">Windy map</button><button type="button" data-wind="rose" aria-pressed="false">Wind rose</button></div>':''}`;
    const close=()=>dialog.close();
    dialog.querySelector('[data-close]').addEventListener('click',close);
    dialog.addEventListener('click',event=>{if(event.target===dialog) close();});
    dialog.addEventListener('close',()=>{
      this._popupCard=null;
      this._popupAirState=null;
      dialog.remove();
      this.shadowRoot.querySelector(`[data-popup="${key}"]`)?.focus({preventScroll:true});
    },{once:true});
    dialog.querySelectorAll('[data-wind]').forEach(tab=>tab.addEventListener('click',()=>{
      if(tab.getAttribute('aria-pressed')==='true') return;
      dialog.querySelectorAll('[data-wind]').forEach(button=>button.setAttribute('aria-pressed',String(tab===button)));
      this._popupContent(dialog,tab.dataset.wind);
    }));
    this.shadowRoot.appendChild(dialog);
    dialog.showModal();
    this._popupContent(dialog,key==='wind'?'map':key);
  }

  _chartHass(hass) {
    const data=this._popupAirState;
    if(!data) return hass;
    return {...hass,states:{...hass.states,[data.entity_id]:data}};
  }
  async _modelPm25() {
    const c=this._config;
    // A model point is chosen independently of Home Assistant's Home zone.
    const latitude=n(c.model_pm25_lat), longitude=n(c.model_pm25_lon);
    if(c.model_pm25!==true||latitude===null||longitude===null||Math.abs(latitude)>90||Math.abs(longitude)>180) return null;
    const lat=latitude.toFixed(2), lon=longitude.toFixed(2);
    const key=lat+','+lon;
    const now=Date.now();
    if(this._pm25Cache?.key===key&&now-this._pm25Cache.at<900000) return this._pm25Cache.data;
    const params=new URLSearchParams({latitude:lat,longitude:lon,domains:'cams_global',hourly:'pm2_5',past_days:'2',forecast_days:'1',timezone:'GMT',timeformat:'unixtime'});
    try {
      const response=await fetch('https://air-quality-api.open-meteo.com/v1/air-quality?'+params,{signal:AbortSignal.timeout(5500)});
      if(!response.ok) return null;
      const h=(await response.json()).hourly;
      const samples=(h?.time??[]).flatMap((time,i)=>{
        const value=n(h.pm2_5?.[i]), date=time*1000;
        return Number.isFinite(date)&&date<=now&&value!==null&&value>=0?[{at:new Date(date).toISOString(),value}]:[];
      });
      if(!samples.length) return null;
      const latest=samples[samples.length-1];
      const data={entity_id:'sensor.canada_weather_desk_model_pm25',state:String(latest.value),attributes:{unit_of_measurement:'µg/m³',friendly_name:'PM2.5 · CAMS model',samples},last_changed:latest.at,last_updated:latest.at};
      this._pm25Cache={key,at:now,data};
      return data;
    } catch (_) {return null;}
  }

  _googlePollenEnabled() {
    return this._config?.pollen_api!==false &&
      Boolean(this._hass?.services?.canada_weather_desk?.get_pollen_forecast);
  }

  _resetPollenVisibility() {
    this._pollenViewCheck=null;
    this._pollenQuietUntil=0;
    clearTimeout(this._pollenVisibilityTimer);
  }

  _checkPollenVisibility() {
    // One on-demand lookup when the dashboard opens, using the same server cache
    // as the popup. Changes to unrelated Home Assistant entities never poll Google.
    if(!this.isConnected||!this._config||!this._googlePollenEnabled()){
      if(this._pollenViewCheck) this._resetPollenVisibility();
      return;
    }
    if(this._pollenViewCheck) return;
    const lat=n(this._config.lat), lon=n(this._config.lon);
    if(lat===null||lon===null) return;
    const view={};
    this._pollenViewCheck=view;
    this._requestPollen(lat,lon).then(reply=>{
      if(this._pollenViewCheck===view) this._applyPollenVisibility(reply?.response);
    }).catch(()=>{}); // Unknown is visible; the popup can show the diagnostic.
  }

  async _requestPollen(lat,lon) {
    return this._hass.callWS({
      type:'call_service',domain:'canada_weather_desk',service:'get_pollen_forecast',
      service_data:{latitude:lat,longitude:lon},return_response:true
    });
  }

  _applyPollenVisibility(result) {
    const hide=result?.status==='quiet'||result?.status==='no_data';
    const seconds=hide?Number(result.hide_for_seconds):0;
    const before=this._pollenQuietUntil>Date.now();
    clearTimeout(this._pollenVisibilityTimer);
    this._pollenQuietUntil=seconds>0?Date.now()+Math.min(seconds,4800)*1000:0;
    if(this._pollenQuietUntil>0) this._pollenVisibilityTimer=setTimeout(()=>{
      this._pollenQuietUntil=0;
      this._render(); // Expiry only restores the tile; it does not fetch.
    },Math.max(1,this._pollenQuietUntil-Date.now()));
    if(before!==(this._pollenQuietUntil>Date.now())) this._render();
  }

  async _loadPollenForecast(dialog,body,token) {
    const status=document.createElement('div');
    status.setAttribute('role','status');
    status.textContent='Loading pollen forecast…';
    body.append(status);
    const lat=n(this._config.lat), lon=n(this._config.lon);
    if(lat===null||lon===null||Math.abs(lat)>90||Math.abs(lon)>180){
      status.textContent='Set this weather card’s latitude and longitude to see a pollen forecast.';
      return true;
    }
    let rows, forecastStatus;
    try {
      const view=this._pollenViewCheck;
      const reply=await this._requestPollen(lat,lon);
      if(this._popupToken!==token||!dialog.open) return false;
      if(this._pollenViewCheck===view) this._applyPollenVisibility(reply?.response);
      if(reply?.response?.cooldown){
        status.textContent='The pollen request limit is active for another location. Try again later.';
        return true;
      }
      rows=reply?.response?.days;
      forecastStatus=reply?.response?.status;
    } catch (_) {
      if(this._popupToken!==token||!dialog.open) return false;
      status.textContent='Home Assistant couldn’t load the pollen forecast. Reload the dashboard and try again.';
      return true;
    }
    if(!Array.isArray(rows)||!rows.length){
      const messages={
        quiet:'Google reports no pollen potential over the next five days.',
        no_data:'Google has no pollen index values for this location over the next five days. This can happen outside pollen season.',
        access_denied:'Google denied access to the Pollen API. Check that it is enabled and that the key allows requests from your Home Assistant server.',
        quota:'Google rejected the request because of a usage limit. Check your Pollen API quotas.',
        request_rejected:'Google rejected the request. Check the weather card coordinates and whether Google covers this location.',
        upstream_error:'Home Assistant couldn’t get a response from Google Pollen. Try again later.'
      };
      status.textContent=Object.hasOwn(messages,forecastStatus)?messages[forecastStatus]:'Pollen forecast unavailable right now.';
      return true;
    }
    status.textContent='Pollen forecast (index 0–5)';
    const table=document.createElement('table');
    table.className='pollen-forecast-table';
    const head=table.createTHead().insertRow();
    for(const name of ['Date','Tree','Grass','Weed']){
      const th=document.createElement('th');
      th.scope='col';
      th.textContent=name;
      head.append(th);
    }
    const tbody=table.createTBody();
    for(const day of rows.slice(0,5)){
      const row=tbody.insertRow();
      row.insertCell().textContent=day.date;
      for(const type of ['tree','grass','weed']) row.insertCell().textContent=day[type]??'—';
    }
    const source=document.createElement('p');
    source.textContent='Source: Includes pollen data from Google';
    body.append(table,source);
    return true;
  }

  async _popupContent(dialog,key) {
    const body=dialog.querySelector('.popup-body'), c=this._config;
    const token=Symbol(key);
    this._popupToken=token;
    this._popupCard=null;
    this._popupAirState=null;
    body.replaceChildren();
    body.classList.toggle('rose',key==='rose');
    body.style.removeProperty('--rose-photo');
    if(key==='rose'&&typeof c.windrose_background==='string'&&c.windrose_background.trim()){
      try {
        const background=c.windrose_background.trim();
        const isLocalMedia=background.startsWith('media-source://media_source/local/');
        let photo;
        if(isLocalMedia){
          const resolved=await this._hass.callWS({type:'media_source/resolve_media',media_content_id:background,expires:300});
          if(this._popupToken!==token||!dialog.open) return;
          if(typeof resolved?.url==='string'&&resolved.mime_type?.startsWith('image/')){
            const mediaUrl=new URL(resolved.url,window.location.origin);
            if(mediaUrl.origin===window.location.origin&&mediaUrl.pathname.startsWith('/media/local/')) photo=mediaUrl;
          }
        } else {
          const url=new URL(background,window.location.origin);
          if(url.origin===window.location.origin||url.protocol==='https:') photo=url;
        }
        if(photo) body.style.setProperty('--rose-photo',`url(${JSON.stringify(photo.href)})`);
      } catch (_) { /* use the built-in backdrop for an invalid URL */ }
    }
    if(key==='map'){
      const coords=this._displayCoordinates();
      if(coords.lat===null||coords.lon===null){body.textContent='Set a location in Home Assistant or in the card configuration.';return;}
      const lat=String(n(c.windy_lat)??Number(coords.lat.toFixed(2)));
      const lon=String(n(c.windy_lon)??Number(coords.lon.toFixed(2)));
      const zoom=String(Math.min(18,Math.max(3,Math.round(n(c.windy_zoom)??15))));
      const params=new URLSearchParams({lat,lon,detailLat:lat,detailLon:lon,zoom,metricWind:'km/h',metricTemp:'°C',level:'surface',overlay:'wind',product:'ecmwf',menu:'',marker:'true',calendar:'now',type:'map',location:'coordinates'});
      const frame=document.createElement('iframe');
      frame.src='https://embed.windy.com/embed2.html?'+params;
      frame.title='Windy wind forecast';
      frame.referrerPolicy='no-referrer';
      body.appendChild(frame);
      return;
    }
    let config;
    if(key==='rose'){
      const windRoseUnits={'km/h':'kph','mph':'mph','m/s':'mps','kn':'knot'};
      const weatherUnit=this._hass?.states[c.weather_entity]?.attributes?.wind_speed_unit;
      const unit=windRoseUnits[weatherUnit]??'kph';
      const weather=this._hass?.states[c.weather_entity]?.attributes??{};
      const speed=units(weather.wind_speed,weather.wind_speed_unit,'wind');
      const bearing=compassDegrees(weather.wind_bearing);
      if(speed!==null||bearing!==null){
        body.innerHTML=`<div class="rose-readings">${speed===null?'':`<span>Wind speed<strong>${num(speed,' km/h',1)}</strong></span>`}${bearing===null?'':`<span>Wind from<strong>${num(Math.round(bearing)%360,'°')} ${esc(compass(weather.wind_bearing))}</strong></span>`}</div>`;
      }
      config=c.windrose_card??{
        type:'custom:windrose-card',refresh_interval:300,data_period:{period_back:'-1d'},
        windspeed_bar_location:'right',
        wind_direction_entity:{entity:c.weather_entity,attribute:'wind_bearing'},
        windspeed_entities:[{
          entity:c.weather_entity,attribute:'wind_speed',name:'Wind speed',
          speed_unit:unit,output_speed_unit:'kph',speed_range_beaufort:false,
          speed_ranges:[
            {from_value:0,color:'#68b8e8'},{from_value:10,color:'#70d2cf'},
            {from_value:20,color:'#b2d37a'},{from_value:30,color:'#f0c66b'},
            {from_value:45,color:'#f18b73'},{from_value:60,color:'#e86c8e'}
          ]
        }],
        rose_config:{first_segment_in_leaves:false,center_circle:{enabled:true,size:55,text:'${calm-percentage}%',text_size:34}},
        current_direction:{show_arrow:true,arrow_size:47,center_circle_size:28},
        colors:{rose_lines:'rgba(198,222,238,.6)',rose_current_direction_arrow:'#ffcf79'}
      };
    } else if(key==='sun'){
      config=c.horizon_card??{type:'custom:horizon-card',time_format:'24',sunrise_sunset_lines:true,night_swap:true,
        fields:{sunrise:true,sunset:true,sunrise_tile:false,sunset_tile:false,dawn:true,noon:true,dusk:true,day_length:true,
          sun_azimuth:true,sun_elevation:true,lux:false,moonrise:true,moonset:true,moon_phase:true,moon_azimuth:true,
          moon_elevation:true,moon_illumination:true}};
    } else if(key==='radar'){
      const coords=this._displayCoordinates();
      config=c.radar_card??{type:'custom:weather-radar-card',height:`${Math.max(180,body.clientHeight)}px`,wind_source:'dwd_aicon',past_minutes:240,map_style:'Auto',center_latitude:coords.lat??undefined,center_longitude:coords.lon??undefined,zoom_level:6,show_playback:true,show_snow:true,show_range:true,show_scale:true,show_layer_toggles:true,show_recenter:true,show_zoom:true,smooth_animation:true,motion_compensation:true};

    } else if(key==='aqhi'){
      const value=n(this._state(c.aqhi_entity));
      const location=first(this._hass?.states[c.aqhi_entity]?.attributes?.location,c.aqhi_label);
      const color=value===null?'#98aec3':value<=3?'#74c7ff':value<=6?'#f2d478':value<=10?'#f69561':'#ee7982';
      const label=location?`${location} AQHI`:'AQHI';
      const states=this._hass?.states??{};
      const co2=states[c.co2_entity]?c.co2_entity:null;
      const particulate=states[c.pm25_entity]?c.pm25_entity:null;
      if((c.aqhi_entity||co2||particulate||c.model_pm25)&&customElements.get('statistics-graph-chart-card')){
        if(!particulate&&c.model_pm25===true) body.textContent='Loading air-quality history…';
        const model=particulate?null:await this._modelPm25();
        if(this._popupToken!==token||!dialog.open) return;
        body.replaceChildren();
        this._popupAirState=model;
        const series=(entity,name,color,decimals)=>({entity,name,color,decimals,align_state:'center',line_width:2.6,fill_opacity:.44,gradient:true});
        const entities=[];
        if(c.aqhi_entity&&!co2) entities.push(series(c.aqhi_entity,label,'#57bce9',1));
        if(co2) entities.push(series(co2,'CO₂','#57bce9',0));
        if(particulate) entities.push({...series(particulate,'PM2.5','#f2bf66',1),y_axis:entities.length?'secondary':'primary'});
        if(model){
          entities.push({...series(model.entity_id,'PM2.5 · CAMS model','#f2bf66',1),y_axis:entities.length?'secondary':'primary',
            data_attribute:'samples',data_time_field:'at',data_value_field:'value'});
        }
        if(entities.length){
          config={type:'custom:statistics-graph-chart-card',hours_to_show:24,
            // Leave room for the range selector, legend, time axis, and source note.
            height:Math.max(100,body.clientHeight-(body.clientWidth<600?190:156)),
            points_per_hour:6,animate_graph:false,default_interval:'24H',
            show_interval_picker:true,interval_picker_position:'center',
            interval_options:['1H','4H','8H','12H','24H'],axis_style:'native',
            align_header:'center',state_layout:'horizontal',data_source:'history',
            show_y2_axis:entities.length>1,show_state:true,show_grid:false,card_shadow:false,show_tooltip_total:false,entities};
        }
      }
      if(!config){
        body.innerHTML=`<div class="aqhi-reading" style="--aq-color:${color}"><strong>${value===null?EMPTY:esc(value)}</strong><div><b>${esc(label)}</b><span>${aqRisk(value)}</span></div></div>`;
        if(c.aqhi_entity) config={type:'history-graph',hours_to_show:24,entities:[{entity:c.aqhi_entity,name:label}]};
      }
    } else if(key==='pollen'){
      const ids=[c.pollen_entity,...(Array.isArray(c.pollen_detail_entities)?c.pollen_detail_entities:[])].filter(id=>typeof id==='string'&&this._hass?.states[id]);
      const googlePollen=this._googlePollenEnabled();
      if(googlePollen){
        if(!await this._loadPollenForecast(dialog,body,token)) return;
      } else if(ids.length) config={type:'entities',entities:[...new Set(ids)]};
      const url=typeof c.pollen_url==='string'&&/^https:\/\//i.test(c.pollen_url)?c.pollen_url:null;
      if(!googlePollen&&!ids.length&&url&&c.pollen_embed===true){
        const frame=document.createElement('iframe');
        frame.className='pollen-frame';
        frame.title='Local pollen forecast';
        frame.setAttribute('sandbox','allow-scripts allow-same-origin');
        frame.referrerPolicy='no-referrer';
        frame.src=url;
        body.appendChild(frame);
      } else if(!googlePollen&&!ids.length){
        body.innerHTML='<p>Live pollen readings are unavailable in Home Assistant.</p>';
      }
      if(url){
        const link=document.createElement('a');
        link.href=url;
        link.target='_blank';
        link.rel='noopener noreferrer';
        link.textContent=c.pollen_link_label??'Open pollen forecast';
        const p=document.createElement('p');
        p.appendChild(link);
        body.appendChild(p);
      }
    }
    if(!config) return;
    try {
      const helpers=await window.loadCardHelpers?.();
      if(this._popupToken!==token||!dialog.open) return;
      let card;
      if(config.type.startsWith('custom:')){
        const tag=config.type.slice(7);
        if(!customElements.get(tag)){
          await Promise.race([customElements.whenDefined(tag),new Promise(resolve=>setTimeout(resolve,3500))]);
          if(this._popupToken!==token||!dialog.open) return;
          if(!customElements.get(tag)) throw new Error('Card unavailable');
        }
        card=document.createElement(tag);
        card.setConfig(config);
      } else {
        if(!helpers) throw new Error('Dashboard helpers unavailable');
        card=helpers.createCardElement(config);
      }
      card.hass=this._chartHass(this._hass);
      body.appendChild(card);
      if(key==='aqhi'&&this._popupAirState){
        const note=document.createElement('p');
        note.className='air-note';
        note.textContent='PM2.5 estimated by CAMS global via Open-Meteo';
        body.appendChild(note);
      }
      if(key==='rose'&&body.style.getPropertyValue('--rose-photo')&&c.windrose_credit){
        const credit=document.createElement('span');
        credit.className='rose-credit';
        credit.textContent=c.windrose_credit;
        body.appendChild(credit);
      }
      this._popupCard=card;
    } catch (error) {
      if(this._popupToken===token&&dialog.open){
        console.warn('Canada Weather Desk popup could not load',key,error);
        body.append('This panel is unavailable.');
      }
    }
  }
  _render() {
    if(!this.shadowRoot || !this._config) return; const c=this._config, e=this._hass?.states?.[c.weather_entity];
    const oldScroll=this.shadowRoot.querySelector('.hours')?.scrollLeft || 0;
    let body='';
    if(!this._hass) body='<div class="notice">Waiting for Home Assistant…</div>';
    else if(!e) body=`<div class="notice">Entity not found: ${esc(c.weather_entity)}</div>`;
    else {
      const m=this._model(), currentCond=cond(m.available?e.state:null,null); const summary=validText(this._state(c.summary_entity));
      const tendency=String(first(this._state(c.tendency_entity),m.a.pressure_tendency,m.a.pressure_trend) || '').toLowerCase(); const arrow=/ris|up|increas/.test(tendency)?' ↑':/fall|down|decreas/.test(tendency)?' ↓':/steady|stable/.test(tendency)?' →':'';
      const aq=n(this._state(c.aqhi_entity)); const aqClass=aq===null?'':aq<=3?'good':aq<=6?'moderate':'poor';
      const normH=this._sensor(c.normal_high_entity,'temp','°C'),normL=this._sensor(c.normal_low_entity,'temp','°C');
      const alerts=this._alert(c.warnings_entity,'warning','Warning')+this._alert(c.watches_entity,'watch','Watch')+this._alert(c.advisory_entity,'advisory','Advisory')+this._alert(c.statements_entity,'advisory','Statement')+this._serviceAlerts();
      const sun=this._hass?.states?.[c.sun_entity]; const sunTime=value=>Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat('en-CA',{timeZone:this._timezone(),hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value)):null;
      const sunrise=sun && !['unknown','unavailable'].includes(sun.state)?sunTime(sun.attributes?.next_rising):null, sunset=sun && !['unknown','unavailable'].includes(sun.state)?sunTime(sun.attributes?.next_setting):null;
      const observationRaw=validText(this._state(c.observation_time_entity)); const observation=Number.isFinite(Date.parse(observationRaw))?new Intl.DateTimeFormat('en-CA',{timeZone:this._timezone(),month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(observationRaw)):observationRaw;
      const wIcon=weatherIcon(...currentCond,'hero');
      const metrics=[];
      metrics.push(this._popupMetric('wind',m.windSource==='Open-Meteo'?'Wind (model)':'Wind',`Current ${num(m.wind,' km/h')}${compass(m.bearing)===EMPTY?'':' '+compass(m.bearing)}`,`Gusts ${num(m.gust,' km/h')}`));
      if(n(m.humidity)!==null) metrics.push(this._metric('Humidity',num(m.humidity,'%')));
      if(n(m.pressure)!==null) metrics.push(this._metric('Pressure',`${num(m.pressure,' hPa')}${arrow}`));
      if(n(m.dew)!==null) metrics.push(this._metric('Dew point',num(m.dew,'°')));
      if(n(m.uv)!==null) metrics.push(this._metric('UV index',num(m.uv,'',1)));
      if(n(m.visibility)!==null) metrics.push(this._metric('Visibility',num(m.visibility,' km',1)));
      metrics.push(this._popupMetric('radar','Precip. chance',n(m.pop)===null?'Radar':num(m.pop,'%')));
      if(n(m.feels)!==null) metrics.push(this._metric('Feels like',num(m.feels,'°')));
      if(c.aqhi_entity) metrics.push(this._popupMetric('aqhi',c.aqhi_label,aq===null?'Unavailable':String(aq),aqRisk(aq),aqClass));
      if(sunrise) metrics.push(this._popupMetric('sun','Sunrise (next)',sunrise));
      if(sunset) metrics.push(this._popupMetric('sun','Sunset (next)',sunset));
      if(!(this._pollenQuietUntil>Date.now())&&(this._googlePollenEnabled()||c.pollen_entity||c.pollen_url)) metrics.push(this._popupMetric('pollen','Pollen',this._state(c.pollen_entity)??'Local forecast'));
      const lows=m.days.map(x=>n(x.low)).filter(x=>x!==null), highs=m.days.map(x=>n(x.high)).filter(x=>x!==null), min=lows.length?Math.min(...lows):0,max=highs.length?Math.max(...highs):1,range=Math.max(1,max-min);
      const days=m.days.map((x,i)=>{
        const co=x.ec?ecCondition(null,x.day?.icon_code ?? x.night?.icon_code):cond(x.condition,x.code), night=x.night?ecCondition(null,x.night.icon_code):null;
        const low=n(x.low),high=n(x.high),left=low===null?0:Math.max(0,Math.min(100,(low-min)/range*100)),width=low===null||high===null?0:Math.max(2,Math.min(100-left,(high-low)/range*100));
        const date=new Date(`${x.time}T12:00:00Z`),name=i===0&&x.time===m.today?'Today':new Intl.DateTimeFormat('en-CA',{weekday:'long',timeZone:'UTC'}).format(date),dateLabel=new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',timeZone:'UTC'}).format(date);
        const raw=validText(x.day?.text_summary || x.night?.text_summary || x.text).trim(),sentence=raw.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim() || raw;
        const panel=(entry,label)=>{if(!entry) return `<div class="period"><b>${label}</b><p>${label} forecast not yet published</p></div>`; const co=ecCondition(null,entry.icon_code), t=n(entry.temperature), temp=t===null?EMPTY:`${entry.temperature_class==='low'?'Low':'High'} ${t<0?`minus ${Math.abs(t)}`:t}°`; return `<div class="period"><b>${weatherIcon(...co,'period-icon')} ${label}</b><span>${esc(temp)}${n(entry.precip_probability)!==null?` · ${num(entry.precip_probability,'%')} chance`:''}</span>${entry.text_summary?`<p>${esc(entry.text_summary)}</p>`:''}</div>`;};
        const details=x.ec?panel(x.day,'Day')+panel(x.night,'Night'):(x.text?`<p>${esc(x.text)}</p>`:''); const open=this._open===x.time;
        return `<div class="day"><button class="day-row" data-day="${esc(x.time)}" aria-expanded="${open}" aria-controls="detail-${i}"><span class="day-name"><b>${esc(name)}</b><small>${esc(dateLabel)}</small></span><span class="day-condition"><span class="day-icons">${weatherIcon(...co,'daily')}${night?weatherIcon(...night,'night'):''}</span><span>${esc(sentence || co[1])}${n(x.pop)!==null?` · ${num(x.pop,'%')}`:''}</span></span><span class="range"><span>${num(low,'°')}</span><span class="track"><i style="left:${left}%;width:${width}%"></i></span><b>${num(high,'°')}</b></span>${icon(open?'chevron-up':'chevron-down','class="chevron"')}</button><div class="detail-wrap ${open?'expanded':''}" id="detail-${i}" ${open?'':'inert'}><div class="detail-inner">${details}</div></div></div>`;
      }).join('');
      const temp=n(m.temp)===null?'':`<div class="temperature">${num(m.temp,'°')}</div>`;
      const highlow=n(m.high)!==null||n(m.low)!==null?`<div class="highlow">${n(m.high)!==null?`H: ${num(m.high,'°')}`:''} ${n(m.low)!==null?`L: ${num(m.low,'°')}`:''}</div>`:'';
      const normal=normH!==null||normL!==null?`<div class="normal">Normal ${normH!==null?`H: ${num(normH,'°')}`:''} ${normL!==null?`L: ${num(normL,'°')}`:''}</div>`:'';
      const checked=this._lastFetch?new Intl.DateTimeFormat('en-CA',{timeZone:this._timezone(),month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(this._lastFetch)):'';
      const source=this._ec?'Forecast: Environment Canada':this._data?'Forecast: Open-Meteo — different source/model':this._loading?'Forecast: loading':'Forecast: unavailable';
      body=`${alerts}${this._outlook(m)?`<div class="precip-outlook">${esc(this._outlook(m))}</div>`:''}<section class="hero"><div class="eyebrow">${esc(c.location_label??m.a.friendly_name??e.entity_id??'Weather')}${observation?` · Observed ${esc(observation)}`:''}</div><div class="hero-main"><div>${temp}<div class="condition">${esc(currentCond[1])}</div>${highlow}${normal}</div><div class="hero-icon">${wIcon}</div></div>${summary?`<p class="outlook"><b>Tonight</b> ${esc(summary.replace(/^tonight[.:,]?\s*/i,''))}</p>`:''}<div class="metrics">${metrics.join('')}</div></section><section class="section"><h2>Hourly forecast</h2>${this._hourly(m)}</section><section class="section daily"><h2>${c.forecast_days}-day forecast</h2>${days||(this._loading?'<div class="skeleton"></div>':'<div class="empty">Daily forecast unavailable</div>')}</section>${this._error?'<div class="fetch-error" role="status">Forecast unavailable — check network</div>':''}<div class="attribution"><button class="refresh" type="button" ${this._loading?'disabled':''}>Refresh</button> Current conditions: Environment Canada · ${source} · Current wind: ${esc(m.windSource)}${m.hours.some(x=>x.windSource==='Open-Meteo')?' · Hourly wind: Open-Meteo (modeled; EC fallback)':''}${observation?` · Observed ${esc(observation)}`:''}${checked?` · Forecast checked ${esc(checked)}`:''}${c.alerts_config_entry_id&&!this._alerts&&!this._loading?' · Enhanced alerts unavailable':''}</div>`;
    }
    const html=`<ha-card>${body}</ha-card>`;
    if(html===this._lastHtml) return;
    this._lastHtml=html;
    if(!this._style){ this._style=document.createElement('style'); this._style.textContent=WFC_CSS; }
    // A full shadow-DOM swap invalidates the browser's scroll anchor and pulls
    // the page back to the top on the next frame; restore the position after
    // that frame has run (double rAF), only when the swap actually happened.
    const scrollY=window.scrollY;
    const restoreToken=(this._scrollRestore=(this._scrollRestore||0)+1);

    const template=document.createElement('template');
    template.innerHTML=html;
    const previous=this.shadowRoot.querySelector('ha-card');
    const card=template.content.firstElementChild;
    const focused=this.shadowRoot.activeElement;
    const restoreHours=focused?.classList.contains('hours');
    const restorePopup=focused?.dataset.popup;
    if(previous) previous.replaceWith(card);
    else this.shadowRoot.prepend(card,this._style);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(this._scrollRestore===restoreToken) window.scrollTo(0,scrollY); }));
    this.shadowRoot.querySelector('.refresh')?.addEventListener('click',()=>this._refresh(true));
    const strip=this.shadowRoot.querySelector('.hours');
    if(strip){
      strip.scrollLeft=oldScroll;
      this._bindHourDrag(strip);
      if(restoreHours) strip.focus({preventScroll:true});
    }
    this.shadowRoot.querySelectorAll('[data-popup]').forEach(button=>{
      button.addEventListener('click',()=>this._openPopup(button.dataset.popup));
      if(restorePopup===button.dataset.popup) button.focus({preventScroll:true});
    });
    this.shadowRoot.querySelectorAll('[data-day]').forEach(button=>button.addEventListener('click',()=>{this._open=this._open===button.dataset.day?null:button.dataset.day;this._render();this.shadowRoot.querySelector(`[data-day="${button.dataset.day}"]`)?.focus();}));
  }
}

/* Lightweight YAML-friendly editor; all fields remain editable in HA's code editor. */
class WeatherForecastCardEditor extends HTMLElement {
  setConfig(config) { this._config={...config}; this._render(); }
  set hass(value) { this._hass=value; }
  connectedCallback() { this._render(); }
  _render() { if(!this._config) return; this.innerHTML=`<div style="padding:12px 0"><label>Weather entity <input type="text" value="${esc(this._config.weather_entity || '')}" style="width:100%;padding:8px;box-sizing:border-box"></label><p>Additional sensors, coordinates and forecast options are available in the YAML editor.</p></div>`; this.querySelector('input').addEventListener('change',e=>{this._config={...this._config,weather_entity:e.target.value};this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:this._config},bubbles:true,composed:true}));}); }
}
// Unique tags: the HACS troinine/ha-weather-forecast-card also defines
// 'weather-forecast-card' and 'weather-forecast-card-editor' when its module
// resource is loaded. Both modules load as independent async scripts (first
// finisher owns the tag), so this card uses its own tags to avoid the race.
if(!customElements.get('canada-weather-desk-editor')) customElements.define('canada-weather-desk-editor',WeatherForecastCardEditor);
if(!customElements.get('canada-weather-desk')) customElements.define('canada-weather-desk',WeatherForecastCard);
window.customCards=window.customCards || [];
if(!window.customCards.some(card=>card.type==='canada-weather-desk')) window.customCards.push({type:'canada-weather-desk',name:'Canada Weather Desk',description:'Environment Canada data: current conditions, 24h hourly, 7-day forecasts.',version:CARD_VERSION,preview:false});
