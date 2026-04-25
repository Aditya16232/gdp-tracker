from curl_cffi import requests
import json

BASE_URL = "https://www.imf.org/external/datamapper/api/v1"

def fetch_imf_data(endpoint):
    url = f"{BASE_URL}/{endpoint}"
    print(f" -> Fetching {url} ...")
    response = requests.get(url, impersonate="chrome", timeout=15)
    try:
        return response.json()
    except json.JSONDecodeError:
        print(f"\n[ERROR] Server returned non-JSON:\n{response.text[:500]}")
        return {}

def main():
    print("Fetching static country names...")
    countries = fetch_imf_data("countries").get('countries', {})

    print("Fetching Nominal GDP (for baseline and history)...")
    gdp_data = fetch_imf_data("NGDPD").get('values', {}).get('NGDPD', {})
    
    # NEW: Fetching the Real GDP Growth Rate (The headline percentage)
    print("Fetching Real GDP Growth Rates...")
    growth_data = fetch_imf_data("NGDP_RPCH").get('values', {}).get('NGDP_RPCH', {})

    final_data = {}

    for code, country_info in countries.items():
        name = country_info.get('label')
        country_gdp = gdp_data.get(code, {})
        country_growth = growth_data.get(code, {})
        
        val_25 = country_gdp.get("2025")
        real_growth_26 = country_growth.get("2026")

        # We need both the 2025 baseline and the 2026 real growth rate
        if val_25 is not None and real_growth_26 is not None:
            try:
                base_2025 = float(val_25) * 1_000_000_000
                headline_growth_percent = float(real_growth_26)
                
                # We calculate the target purely based on the Real Growth percentage.
                # This guarantees the ticking meter perfectly matches the headline rate.
                target_2026 = base_2025 * (1 + (headline_growth_percent / 100))
                
                history = {}
                for year in range(2000, 2027):
                    y_str = str(year)
                    if y_str in country_gdp:
                        history[y_str] = float(country_gdp[y_str]) * 1_000_000_000

                final_data[code] = {
                    "name": name,
                    "base_gdp": base_2025,
                    "target_gdp": target_2026,
                    "growth_rate_percent": headline_growth_percent,
                    "year_of_data": "2026",
                    "history": history
                }
            except ValueError:
                continue

    sorted_data = dict(sorted(final_data.items(), key=lambda item: item[1]['base_gdp'], reverse=True))

    with open('data.json', 'w') as f:
        json.dump(sorted_data, f, indent=2)
        
    print(f"\nSuccess! Saved {len(sorted_data)} countries to data.json")

if __name__ == "__main__":
    main()