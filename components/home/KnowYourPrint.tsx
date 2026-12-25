"use client";

import React, { useEffect } from "react";
import { PrintStory360 } from "@/components/home/PrintStory360";

export function KnowYourPrint() {
  // Redirect legacy /#why-district19 anchors smoothly onto #know-your-print
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "#why-district19") {
      document.getElementById("know-your-print")?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  return <PrintStory360 />;
}
