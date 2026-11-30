import * as Location from "expo-location";

export type CurrentPlace = {
  latitude: number;
  longitude: number;
  /** A readable name like "Silay City, Negros Occidental", or null if it couldn't be worked out. */
  label: string | null;
};

/** "Silay City, Negros Occidental" from the pieces the phone's geocoder returns. */
function formatPlace(place: Location.LocationGeocodedAddress): string | null {
  const first = place.city || place.subregion || place.district || place.name;
  const second =
    place.subregion && place.subregion !== first
      ? place.subregion
      : place.region;

  const parts = [first, second].filter(
    (part, i, all): part is string => !!part && all.indexOf(part) === i,
  );
  return parts.length ? parts.join(", ") : null;
}

/**
 * Asks for permission, reads the phone's GPS position, and looks up the place name.
 * Throws an Error with a message that is safe to show to the user.
 */
export async function getCurrentPlace(): Promise<CurrentPlace> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error(
      "Location permission was denied. Allow it in your phone's settings to use GPS.",
    );
  }
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new Error(
      "Please turn on your phone's location (GPS) and try again.",
    );
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const { latitude, longitude } = position.coords;

  let label: string | null = null;
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (place) label = formatPlace(place);
  } catch {
    // no place name available (e.g. no internet) - the coordinates are still valid
  }

  return { latitude, longitude, label };
}
