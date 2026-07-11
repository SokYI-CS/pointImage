"use client";

import { useState } from "react";
import Image from "next/image";
import { Settings, FileBarChart2, SlidersHorizontal, Menu, X } from "lucide-react";

const navItems = [
    { label: "Setting", icon: Settings, href: "/settings" },
    { label: "Report", icon: FileBarChart2, href: "/report" },
    { label: "Customize", icon: SlidersHorizontal, href: "/customize" },
];

export default function Navbar() {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <nav className="w-full border-b border-gray-200 bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
                {/* Logo */}
                <div className="flex items-center gap-2">
                    <Image
                        src="/point-logo.png"
                        alt="Point"
                        width={32}
                        height={32}
                        className="h-8 w-8 object-contain"
                    />
                    <span className="text-lg font-semibold text-gray-900">Point</span>
                </div>

                {/* Desktop nav */}
                <div className="hidden items-center gap-6 md:flex">
                    {navItems.map(({ label, icon: Icon, href }) => (
                        <a
                            key={label}
                            href={href}
                            className="flex items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-gray-900"
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </a>
                    ))}
                </div>

                {/* Mobile menu button */}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="flex items-center justify-center rounded-md p-2 text-gray-600 hover:bg-gray-100 md:hidden"
                    aria-label="Toggle menu"
                    aria-expanded={isOpen}
                >
                    {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                </button>
            </div>

            {/* Mobile nav dropdown */}
            {isOpen && (
                <div className="border-t border-gray-200 px-4 pb-4 md:hidden">
                    <div className="flex flex-col gap-1 pt-2">
                        {navItems.map(({ label, icon: Icon, href }) => (
                            <a
                                key={label}
                                href={href}
                                onClick={() => setIsOpen(false)}
                                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                            >
                                <Icon className="h-4 w-4" />
                                {label}
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </nav>
    );
}