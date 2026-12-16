package pro.radar.study

// Joining two independent backups has no common ancestor. Keep both notes,
// never override an existing plan or discard a collection with the same id.
fun joinLessons(local:Obj,remote:Obj):Obj {
    val result=profile(local.toString())
    val lessons=result.section("lessons")
    val other=remote.section("lessons")
    for(id in other.keysList()){
        val a=lessons.optJSONObject(id)
        val b=other.getJSONObject(id)
        if(a==null){lessons.put(id,b);continue}
        val newer=java.time.Instant.parse(a.getString("updatedAt")).isBefore(java.time.Instant.parse(b.getString("updatedAt")))
        val merged=Obj((if(newer)b else a).toString())
        val notes=listOf(a.getString("note"),b.getString("note")).filter{it.isNotBlank()}.distinct()
        val note=notes.firstOrNull{n->notes.all{n.contains(it)}}?:notes.joinToString("\n\n———\n\n")
        val marks=listOf(a,b).flatMap{row->
            val arr=row.getJSONArray("marks")
            (0 until arr.length()).map{arr.getDouble(it)}
        }.distinct().sorted()
        require(marks.size<=500 && note.length<=100000)
        merged.put("marks",org.json.JSONArray(marks)).put("note",note)
            .put("done",a.getBoolean("done")||b.getBoolean("done"))
        lessons.put(id,merged)
    }
    for(field in listOf("visits","minutes","track","plans","practice","groups")){
        val dest=result.section(field)
        val incoming=remote.section(field)
        for(id in incoming.keysList()){
            if(!dest.has(id))dest.put(id,incoming.get(id))
            else if(field=="minutes")dest.put(id,maxOf(dest.getInt(id),incoming.getInt(id)))
            else if(field=="visits"&&java.time.Instant.parse(incoming.getString(id)).isAfter(java.time.Instant.parse(dest.getString(id))))dest.put(id,incoming.get(id))
        }
    }
    if(result.isNull("plan"))result.put("plan",remote.get("plan"))
    return profile(result.toString())
}
