import { db } from "@/db";
import { users } from "@/db/schema"
import { NextRequest } from "next/server";

export async function GET(request: NextRequest){
    try {
        const usersList = await db.select().from(users)
    } catch (error) {}
}