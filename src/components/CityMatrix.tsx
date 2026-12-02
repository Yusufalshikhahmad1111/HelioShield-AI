import type { Language, LocationInfo, OperationalDomain } from '../lib/types';
import { REFERENCE_CITIES } from '../lib/physics/fixtures';
import {
  computeGeomagneticLatitude,
  computeMinKpForAurora,
} from '../lib/physics/geomagnetic';
import { t } from '../lib/i18n';

interface CityMatrixProps {
  language: Language;
  activeLocation: LocationInfo;
  currentKp: number;
  onInspectCity: (city: {
    cityName: string;
    lat: number;
    lon: number;
    domain: OperationalDomain;
  }) => void;
}

export function CityMatrix({
  language,
  activeLocation,
  currentKp,
  onInspectCity,
}: CityMatrixProps) {
  const copy = t(language);

  return (
    <section id="city-matrix" className="scroll-mt-20 space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#F5EFE6] headline-balance">
          {copy.citiesTitle}
        </h2>
        <p className="mt-1 text-sm text-[#A89B8C] max-w-3xl">
          {copy.citiesSubtitle}
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#2A231C] bg-[#13110F]">
        <table className="w-full text-start border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#241E18] bg-[#100E0C] text-xs font-semibold text-[#9C8E7E]">
              <th className="px-5 py-3.5 text-start">{copy.colCity}</th>
              <th className="px-4 py-3.5 text-start">{copy.colGeoLat}</th>
              <th className="px-4 py-3.5 text-start">{copy.colMagLat}</th>
              <th className="px-4 py-3.5 text-start">{copy.colMinKp}</th>
              <th className="px-4 py-3.5 text-start">{copy.colNote}</th>
              <th className="px-5 py-3.5 text-end">{copy.colAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#211B16]">
            {REFERENCE_CITIES.map((city) => {
              const magLat = computeGeomagneticLatitude(city.lat, city.lon);
              const minKp = computeMinKpForAurora(magLat);
              const isSelected =
                Math.abs(activeLocation.lat - city.lat) < 0.25 &&
                Math.abs(activeLocation.lon - city.lon) < 0.25;
              const auroraReachableNow = currentKp >= minKp;

              return (
                <tr
                  key={city.id}
                  className={`transition-colors ${
                    isSelected ? 'bg-[#1E1812]' : 'hover:bg-[#181410]'
                  }`}
                >
                  <td className="px-5 py-3.5 font-medium text-[#F5EFE6] whitespace-nowrap">
                    {language === 'ar' ? city.nameAr : city.name}
                    <span className="block text-xs font-normal text-[#8B7E70]">
                      {language === 'ar' ? city.countryAr : city.country}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#C7B9A8] whitespace-nowrap">
                    {city.lat.toFixed(2)}° N
                  </td>
                  <td className="px-4 py-3.5 font-mono-tabular text-xs font-semibold text-[#FBBF24] whitespace-nowrap">
                    {magLat.toFixed(2)}°
                  </td>
                  <td className="px-4 py-3.5 font-mono-tabular text-xs whitespace-nowrap">
                    <span
                      className={
                        auroraReachableNow ? 'text-[#4ADE80] font-semibold' : 'text-[#D8CEC2]'
                      }
                    >
                      ~{minKp.toFixed(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs leading-relaxed text-[#B8ADA0] max-w-md">
                    {language === 'ar' ? city.operationalNoteAr : city.operationalNoteEn}
                  </td>
                  <td className="px-5 py-3.5 text-end whitespace-nowrap">
                    <button
                      type="button"
                      data-tour={`city-inspect-${city.id}`}
                      onClick={() =>
                        onInspectCity({
                          cityName: city.name,
                          lat: city.lat,
                          lon: city.lon,
                          domain: city.defaultDomain,
                        })
                      }
                      aria-label={`${copy.inspectCity} ${
                        language === 'ar' ? city.nameAr : city.name
                      }`}
                      className="min-h-[36px] rounded-md border border-[#3B3025] bg-[#17130F] px-3.5 py-1.5 text-xs font-medium text-[#F5EFE6] transition-colors hover:border-[#F59E0B] hover:text-[#FBBF24] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
                    >
                      {copy.inspectCity}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
