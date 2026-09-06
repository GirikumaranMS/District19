"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function AnnouncementBar() {
  const [text, setText] = useState("MEN'S 240-250 GSM FRENCH TERRY OVERSIZED TEES • PAN INDIA SHIPPING • CUSTOM DESIGNS NO MOQ • WEAR YOUR IDENTITY");
  const [link, setLink] = useState("/shop");

  useEffect(() => {
    // Optionally fetch active announcement from API
    fetch("/api/cms/announcements")
      .then((res) => res.json())
      .then((data) => {
        if (data.announcements && data.announcements.length > 0) {
          setText(data.announcements[0].text);
          if (data.announcements[0].link) setLink(data.announcements[0].link);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="bg-[#121212] border-b border-[#222222] text-white py-2 px-4 text-center text-[11px] font-bold tracking-widest uppercase flex items-center justify-center gap-2 group">
      <Link href={link} className="inline-flex items-center gap-1.5 hover:text-neutral-300 transition-colors">
        <span>{text}</span>
        <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
      </Link>
    </div>
  );
}
