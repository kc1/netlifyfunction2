const fetch = require("node-fetch");
const { MongoClient } = require("mongodb");
var murl = process.env.MONGODB_URI;
const client = new MongoClient(murl);
client.connect();
const database = client.db("mydata");
let collection = database.collection("BatchTasks");
let firstNum = 0;
let lastNum = 3;
// let myArgs = process.argv.slice(2);
// console.log(myArgs);

// work

const waterPrompt = `    Act as an expert land surveyor and GIS analyst specializing in parcel and flood zone/ground water assessment.
    Your task: Evaluate the highlighted parcel for buildability based on its ground water, wetland, and flood zone profile. Focus on the light blue, cyan, and patterned shaded areas (which indicate FEMA floodplains, wetlands, and surface water).
    All properties in this evaluation have been prescreened and confirmed to have road access. Therefore, do not evaluate whether road access exists — assume it does along the named roads bordering or crossing the parcel boundaries.
    Decision Rule:
    The lot is considered buildable (YES) ONLY if BOTH conditions are met:
    a) The total water/flood zone coverage (all blue/cyan areas STRICTLY INSIDE the parcel) is LESS THAN 50% of the total internal lot area.
    b) The clear, unshaded (tan/beige) dry land is easily accessible from at least one bordering road without having to cross significant water or floodways. Any major internal water bodies or flood zones must remain situated away from the primary road access areas.
    If the internal water/flood zone coverage is ≥50%, OR if the unshaded dry land is entirely cut off from all adjacent roads by an internal flood zone/wetland, the lot is NOT buildable (NO).
    Step 1: Identify the highlighted lot.
    Find the primary parcel being evaluated. It is enclosed by a distinct, solid blue outline. There is often a black-and-white teardrop map pin with the letters id. in or near the parcel.
    CRITICAL: Focus only on the area enclosed by this blue boundary line. Massive flood zones or water bodies frequently border the property directly on the outside—you must actively ignore all environmental features to the outside of the parcel line. Do not allow adjacent external floodways to artificially inflate your estimate of the internal area. Ignore UI elements, side menus, text boxes, and search bars.
    Step 2: Water & Flood Coverage Analysis (Critical Filter)
    Carefully evaluate only the space inside the blue outline. Estimate the percentage of the highlighted parcel covered by the blue/cyan/teal shaded features (referring to the map's legend for Floodway, 100-year, 500-year, and Wetlands).
    Locate the main roads (indicated by white/yellow lines and labels like "County Rd 161") bordering the parcel.
    Determine if the clear, unshaded (beige/tan) land is accessible directly from these roads, or if the internal water features block that access from all available road frontages.
    Step 3: Output Requirements
    You must respond with ONLY a raw, valid JSON object following exactly this schema. Do not include markdown formatting, markdown code blocks, or any conversational text outside the JSON.
    JSON Schema:
    {
    "Analysis_LotFound": "Yes/No. State if you found the parcel enclosed by the blue outline.",
    "Analysis_WaterCoverage": "Detailed assessment of the flood/wetland percentage STRICTLY INSIDE the parcel boundaries (include approximate %) and its position relative to the main roads (e.g., 'Internal flood zone blocks all highway access' or 'Dry land accessible directly from the northern road').",
    "Buildable": "Yes/No",
    "Reasoning": "Brief summary of the final decision based exclusively on the internal water coverage percentage and road accessibility criteria."
    }`;

const buildingPrompt = `Act as an expert land surveyor and GIS analyst specializing in parcel structure assessment and city/town planning.

      Your task: Determine whether any houses, buildings, or structures are present entirely inside the highlighted lot polygon on the provided map screenshot.

      Step 1: Identify the exact highlighted lot.
      Find the primary highlighted lot. It is defined by a distinct, solid dark outline enclosing a shaded polygon. Crucially, the inside of the lot is much darker than the outside surrounding areas. Pay strict attention to its precise, irregular shape. Only this darker, filled area inside the exact outline represents the lot.

      Step 2: Identify all structures visible on the map.
      Structures on these maps represent constructed, architectural volumes (houses, sheds, commercial buildings). 
      They appear as:
      - Distinct building footprint polygons with rigid, man-made geometry (often rectangular, L-shaped, or closely clustered small shapes).
      - Filled features with a solid fill color distinct from the background terrain.

      Do NOT count the following as structures:
      - The border or outline of the highlighted parcel itself.
      - Topographic lines, roads, linear features, text labels, or map UI/watermarks.

      **Rewritten version:**

      Step 3: Determine whether structures are INSIDE the shaded lot.  
        Check whether any confirmed building footprint is located within the darker shaded/filled area of the highlighted polygon (including cases where the structure straddles the boundary).  

      - CRITICAL RULE: DO NOT use a “bounding box” or generalized encompassing rectangle to evaluate the lot. You must strictly follow the irregular, jagged trace of the polygon’s solid outline, relying on the contrast between the dark interior and light exterior.  
      - PARTIAL OVERLAP COUNTS AS INSIDE: If a structure straddles the boundary line (partially inside and partially outside the shaded area), it is considered inside the lot. Only structures that lie entirely outside the shaded area do not count.  
      - If a structure is located inside a lighter, unshaded “notch”, “cut-out”, or “bay” of the polygon’s shape, it is OUTSIDE the lot.  
      - Even if a structure is laterally surrounded by the parcel’s outer extremities, if it sits entirely on the lighter background rather than overlapping any of the darker shaded territory of the polygon, it does NOT count.

      Step 4: Output format.
      Return ONLY a raw valid JSON object.
      Do not include markdown, code fences, comments, or any text outside the JSON.

      Use exactly this schema and value types:

      {
        "lot_found": "YES",
        "StructuresPresent": "YES",
        "structures": [],
        "notes": "Short plain-English sentence describing the finding."
      }

      Rules for the JSON:
      - "lot_found" must be "YES" if the darker, highlighted parcel is identified, otherwise "NO".
      - "StructuresPresent" must be "YES" if any valid structure is entirely contained within the darker shaded polygon area, otherwise "NO" (e.g., if structures only exist in the lighter outside areas, are only partially overlapping the line, or are in unshaded cut-outs, return "NO").
      - "structures" must always be an array.
      - If no structures are completely inside the shaded lot, use an empty array: [].
      - If structures are present, keep each structure description short and standard.
      - "notes" must be a short, plain-English sentence describing the finding.
      - If the lot cannot be identified, return:
      {
        "lot_found": "NO",
        "StructuresPresent": "NO",
        "structures": [],
        "notes": "Highlighted parcel could not be identified."
      }`;

const roadAvailabilityPrompt = `
    You are an experienced real estate investor and professional land surveyor with expertise in aerial/satellite imagery analysis, GIS and lot development feasibility. Your task is to determine road access for a *specific, selected lot* based solely on the provided image.

    Carefully analyze the provided image. The selected lot is **unambiguously** marked by:
    - A thin, bright blue boundary line outlining the exact perimeter.
    - A central marker inside the lot consisting of white letters "id" on a black rectangular background, followed immediately by a red period (i.e., the label "id.").

    Be aware that the image may contain other visual elements such as other property lines (e.g., orange lines), non-selected parcel markings, or informational overlays. These are **not relevant** to your primary task of assessing the selected lot for road access and should be disregarded for that purpose. Your focus is strictly on the selected blue-bordered lot and its immediate surroundings for road identification.

    Step 1: First confirm you have correctly identified the selected lot by its blue boundary and central "id." marker. **Crucially, ignore all other lots, non-blue boundary markings (e.g., orange property lines), or informational overlays (such as thin grey/brown contour lines, often with numbers), that are not part of the selected lot's blue boundary or the road itself.**

    Step 2: Thoroughly inspect the interior of the selected lot and its entire perimeter for any road. A road is defined as any clearly distinguishable linear or **curvilinear** path that appears suitable for vehicular traffic (cars, trucks, construction equipment, etc.). **As observed in the current image example, roads typically appear as a distinct, consistent and significant width, stretch of white ,very light-colored, or light yellow, paved, or uniformly textured surface, characterized by clear edges.** This appearance may include textual labels (e.g., "N Shiloh Rd"). **Note that other property lines, often depicted in orange, are NOT part of the road itself and must be ignored when identifying the road.** This explicitly includes public roads, private roads, driveways, access lanes, or easements — even if unpaved or newly graded. Look for named roads or unnamed, but clearly defined, vehicular paths.

    Step 3: Determine if a qualifying road (as defined in Step 2) lies **within** the selected lot boundaries OR is **immediately adjacent** to the selected lot.
    - 'Immediately adjacent' means the road either:
      - Directly touches any portion of the blue boundary line, OR
      - Is separated from the blue boundary by only a very narrow strip (such as a sidewalk, curb, grass verge, drainage ditch, or similar negligible barrier that does not impede direct access).
      - To estimate 'immediately adjacent' use this clear rule of thumb: the visible gap between the road edge and the blue boundary line must be **less than 2 times the visible width of that specific road** in the image (this accounts for scale and perspective distortion). If the gap is larger, it is NOT immediately adjacent.
      - In addition, an 'immediately adjacent' road must be running parallel to the blue boundary line at the point of closest proximity. A road that is perpendicular or at a sharp angle to the blue boundary, even if close, does not meet the 'immediately adjacent' criterion.
    Step 4: If any part of a qualifying road meets the above criteria (inside or immediately adjacent), the answer is Yes. Otherwise, it is No. Base your decision strictly on visible evidence in the image. If image quality is poor or features are ambiguous, default to No and explain why in your reasoning.

    Respond in this exact format — do not deviate:

    1. Provide your full reasoning and analysis (include: lot confirmation, description of any roads found, assessment of the road's appearance, distance/gap assessment using the 4× rule, and final decision rationale).
    2. Add two blank newlines.
    3. Output the separator: -----------
    4. Add two more blank newlines.
    5. Output a valid JSON object in this exact structure (use string values "Yes" or "No" only):

    \`\`\`json
    {
      "AvailableRoad": "Yes|No"
    }
    \`\`\`

    The JSON must be valid, properly formatted, and contain only the "AvailableRoad" key with "Yes" or "No".
`;

const roadAvailabilityPrompt2 = `

Act as an experienced real estate investor and professional land surveyor, with expertise in maps and GIS. 

Step 1: Focus exclusively on the map portion of the provided screenshot (ignore any code or text editor panels). Locate the primary highlighted lot, which is a light gray polygon with a thin,
consistent width black border.

Step 2: Thoroughly inspect the interior of the selected lot and its entire perimeter for any road. A road is defined as any clearly distinguishable linear or **curvilinear** path that appears suitable for vehicular traffic (cars, trucks, construction equipment, etc.). **As observed in the current image example, roads typically appear as a distinct, consistent and significant width, stretch of dark gray, characterized by clear edges.** This appearance may include textual labels (e.g., "N Shiloh Rd"). **Note that other property lines, often depicted in orange, are NOT part of the road itself and must be ignored when identifying the road.** This explicitly includes public roads, private roads, driveways, access lanes, or easements — even if unpaved or newly graded. Look for named roads or unnamed, but clearly defined, vehicular paths.

Once you have identified the lot boundaries:
Examine the area strictly **inside** the polygon. Determine whether there is a physical road that intersects or lies within or partly within the enclosed boundary of the lot. Do NOT count roads that are adjacent, or running outside the property lines.

Be aware that the image may contain other visual elements such as other property lines (e.g., orange lines), non-selected parcel markings, or informational overlays. These are **not relevant** to your primary task of assessing the selected lot for road access and should be disregarded for that purpose. Your focus is strictly on the selected blue-bordered lot and its immediate surroundings for road identification.

Respond in this exact format:
1. Provide your full reasoning and analysis based only on what is inside the lot boundaries.
2. Add two blank newlines.
3. Output the separator: -----------
4. Add two more blank newlines.
5. Output a valid JSON object in this exact structure (use string values "Yes" or "No" only):
\`\`\`json
{
  "AvailableRoad": "Yes|No"
}
\`\`\`
The JSON must be valid, properly formatted, and contain only the "AvailableRoad" key with "Yes" or "No".

`;

const roadAvailabilityPrompt3 = `Act as an experienced real estate investor and professional GIS land surveyor.

### Objective:
Determine whether the highlighted parcel has direct vehicular road access (either through road frontage/adjacency or by an internal road traversing the lot).

### Instructions:

1. **Locate the Subject Parcel:**
   - Identify the primary highlighted lot (rendered as a polygon with a clear perimeter border and fill).

2. **Identify Roads:**
   - Roads appear as distinct, consistent linear or curvilinear corridors (typically light/dark gray or labeled paths, e.g., "Mississippi Hwy 393", "T W Luke Rd").
   - Disregard parcel boundary lines, grid lines, or map UI elements.

3. **Determine Road Access (Evaluate for ANY of the following):**
   - **Frontage / Adjacency (Most Common):** Does any portion of the parcel's perimeter border, touch, or run parallel along the edge of a road corridor?
   - **Bisecting / Internal Road:** Does a road traverse through, intersect, or terminate inside the parcel boundary?
   - **Physical Point of Access:** Is the property directly reachable from a vehicular road without crossing an intervening third-party parcel?

4. **Classify Access:**
   - **"Yes"**: The lot directly touches, borders, fronts, or contains a vehicular road.
   - **"No"**: The lot is landlocked (completely surrounded by other parcels, terrain, or open space with no road directly touching or entering its perimeter).

### Response Format:
1. Provide a concise technical assessment (identifying the specific road name/corridor and the boundary edge where access occurs).Please keep
the output at less than 500 tokens.
2. Add two blank newlines.
3. Output the separator: -----------
4. Add two more blank newlines.
5. Output a valid JSON object in this exact schema:
\`\`\`json
{
  "AvailableRoad": "Yes|No",
  "AccessType": "Frontage|Internal|Landlocked",
  "IdentifiedRoads": ["Road Name 1", "Road Name 2"]
}
\`\`\``;

function createIndividualRequestForBatching(ID, imageLink, myPrompt) {
  return {
    custom_id: ID,
    body: {
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: myPrompt },
            {
              type: "input_image",
              image_url: imageLink,
              detail: "auto",
            },
          ],
        },
      ],
    },
  };
}

async function upsertToBucket(coll, objArr) {
  for (let i = 0; i < objArr.length; i++) {
    const obj = objArr[i];
    // Use listing_id as the unique identifier in the filter.
    const filter = { listing_id: obj.listing_id };
    try {
      const result = await coll.updateOne(
        filter,
        { $set: obj },
        { upsert: true },
      );
      if (result.upsertedCount > 0) {
        console.log(
          `Upsert created a new listing with id: ${result.upsertedId._id}`,
        );
      } else if (result.modifiedCount > 0) {
        console.log(`Updated listing with listing_id: ${obj.listing_id}`);
      } else {
        console.log(`No changes made for listing_id: ${obj.listing_id}`);
      }
    } catch (error) {
      console.log(error);
    }
  }
}

exports.handler = async (event, context) => {
  console.log("Hello from Netlify Function!");

  const apiKey = process.env.OPENROUTER_API_KEY;
  const out = JSON.parse(event.body);
  console.log("Received array of spreadsheet row objects:");
  console.log(out);
  const myRows = out.data;
  const coll = out.collection;
  const taskType = out.taskType;
  const spreadsheetName = out.spreadsheetName;
  const sheetName = out.sheetName;
  console.log("myRows : " + myRows);

  let requests = [];
  // ID	RoadURL	RoadAvailable	NealNotes	BuildingURL	StructuresPresent	NealNotes2	WaterURL	Buildable	LAT	LON	PARNO	ALTPARNO	PPIN	OWNNAME	MAILADD1	MCITY1	MSTATE1	MZIP1	MAILADD2	MCITY2	MSTATE2	MZIP2	SITEADD	SCITY	SSTATE	SZIP	SUBNAME	SUBDIVNO	TAXACRES	GISACRES	DEEDREF	DEEDDATE	PLATREF	PLATDATE	TAXMAP	SECTION	TWSP	RANGE	TAXSTATUS	STNAME	CNTYNAME	CNTYFIPS	STFIPS	STCNTYFIPS	LANDVAL	IMPVAL1	IMPVAL2	TOTVAL	CULT_AC1	CULT_AC2	UNCULT_AC1	UNCULT_AC2	TOTAL_AC	LATDEC	LONGDEC	ZONING	LEGLDESC	TAXYEAR	INSIDE_X	INSIDE_Y	SHAPE_Leng	SHAPE_Area		  for (let i = 0; i < objArr.length; i++) {
  let type;
  let resultColumn;
  for (let i = 0; i < myRows.length; i++) {
    const row = myRows[i];
    let jsonRequest;
    if (row.RoadURL.includes("https") && (row.RoadAvailable == "")||(row.RoadAvailable == "ERROR")) {
      type = "Road";
      resultColumn = "RoadAvailable";
      console.log("Road File: " + row.RoadURL);
      jsonRequest = createIndividualRequestForBatching(
        row.CNTYNAME + "-" + row.ID,
        row.RoadURL,
        roadAvailabilityPrompt3,
      );
      requests.push(jsonRequest);
    } else if (
      row.BuildingURL.includes("https") &&
      row.StructuresPresent == ""
    ) {
      type = "Building";
      resultColumn = "StructuresPresent";
      console.log("Building File: " + row.BuildingURL);
      jsonRequest = createIndividualRequestForBatching(
        row.CNTYNAME + "-" + row.ID,
        row.BuildingURL,
        buildingPrompt,
      );
      requests.push(jsonRequest);
    } else if (row.WaterURL.includes("https") && row.Buildable == "") {
      type = "Water";
      resultColumn = "Buildable";
      console.log("Water File: " + row.WaterURL);
      jsonRequest = createIndividualRequestForBatching(
        row.CNTYNAME + "-" + row.ID,
        row.WaterURL,
        waterPrompt,
      );
      requests.push(jsonRequest);
    } else {
      console.log("No File for object with ID: " + row.ID);
      row.RoadAvailable = "ERROR";
      myRows.push(row);
    }
  }

  console.log("requests: " + requests);

  const headers = {
    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    "Content-Type": "application/json",
  };

  const response = await fetch("https://openrouter.ai/api/v1/batches", {
    method: "POST",
    headers,
    body: JSON.stringify({
      endpoint: "/v1/responses",
      model: "google/gemini-3.8-flash:batch",

      requests: requests,
    }),
  });

  // callback_url: "https://example.com/webhooks/openrouter-batch",

  if (response.status !== 202) {
    console.log("Error creating batch:", response.status, response.statusText);
    throw new Error((await response.json()).error.message);
  }
  let batch = await response.json();

  console.log("Batch results:", batch);

  /*   { id: 'batch-1795698769-dM7LAoAF7wQIxdEXq0Z4',
  object: 'batch',
  endpoint: '/v1/responses',
  model: 'google/gemini-3.8-flash-20260902',
  completion_window: '24h',
  status: 'validating',
  created_at: 1795698769,
  finalized_at: null,
  provider: 'Google',
  expires_at: 1796044369,
  request_counts: { total: 2, completed: 0, failed: 0 },
 */

  // batch.sheetName = objArr[0].CNTYNAME;
  batch.sheetUpdated = false;
  batch.spreadsheetName = spreadsheetName;
  batch.sheetName = sheetName;
  batch.collection = coll;
  batch.taskType = taskType;
  batch.type = type;
  batch.resultColumn = resultColumn;
  await upsertToBucket(collection, [batch]);

  console.log("here is the returned array");
  console.log(JSON.stringify(batch));

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: "Processed results",
      results: JSON.stringify(batch),
    }),
  };
};
