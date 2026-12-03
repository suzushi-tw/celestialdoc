import Link from "next/link"

import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Image from "next/image"
import { StringOrTemplateHeader } from "@tanstack/react-table"
import { ScrollArea } from "../ui/scroll-area"
import { Markdown } from "@lobehub/ui"
interface Gistviewprop {
    filename: string
    filelanguage: string
    text: string
}

// Use a fence longer than any backtick run in the text, so shared text can't close the
// code block early and have the rest rendered as arbitrary markdown.
function toCodeBlock(language: string, text: string) {
    const safeLanguage = /^[A-Za-z0-9_+#.\-]{0,30}$/.test(language) ? language : ""
    const longestRun = (text.match(/`+/g) || []).reduce((max, run) => Math.max(max, run.length), 0)
    const fence = "`".repeat(Math.max(3, longestRun + 1))
    return `${fence}${safeLanguage}\n${text}\n${fence}`
}

export function Gistview({ filename, filelanguage, text }: Gistviewprop) {
    return (
        <Card className="mx-auto max-w-5xl w-full">
            <CardHeader>
                <CardTitle className="text-2xl">{filename}</CardTitle>
                {/* <CardDescription>
                    The file you are looking for has being removed or deleted by the owner !
                </CardDescription> */}
            </CardHeader>
            <CardContent className="space-y-2">


                <div className="space-y-1 mt-3">
                    {/* <Label htmlFor="message">Preview</Label> */}
                    {/* <StoryBook levaStore={store}> */}
                    <ScrollArea className="h-[calc(100vh-3.5rem-15rem)]">
                        <Markdown>{toCodeBlock(filelanguage, text)}</Markdown>
                    </ScrollArea>

                    {/* </StoryBook> */}
                </div>

                <div className="items-center justify-center">
                    {/* <Image alt="not-found" height={200} width={100} src={"/hikkoshi2_l.png"} quality={100} /> */}
                </div>
                
            </CardContent>
            <CardFooter>
                <Button>
                    <Link href="/gist">
                    Create your own Gist
                    </Link>
                </Button>
            </CardFooter>
        </Card>
    )
}
