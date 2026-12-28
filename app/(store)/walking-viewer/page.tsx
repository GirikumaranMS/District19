import type { Metadata } from "next";
import WalkingTshirtViewer from "@/components/3d/WalkingTshirtViewer";

export const metadata: Metadata = {
  title: "Walking T-Shirt 3D Viewer",
  description:
    "Interactive React Three Fiber viewer to preview the walking T-shirt animation, swap transparent PNG graphics, toggle fabric colour, and export WebM/MP4 clips.",
};

export default function WalkingViewerPage() {
  return <WalkingTshirtViewer />;
}
