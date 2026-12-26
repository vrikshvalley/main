import PlantDoctorView from "./PlantDoctorView";

// This page can be days old when someone opens it. The booking dates start from the
// moment it was made, so the browser's first draw matches, then move to the present.
export default function PlantDoctorPage() {
  return <PlantDoctorView madeAt={Date.now()} />;
}
