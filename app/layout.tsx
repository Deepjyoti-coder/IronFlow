import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"IRONFLOW | Gym Growth OS",description:"The operating system for independent gyms.",icons:{icon:"/favicon.svg"}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>}
