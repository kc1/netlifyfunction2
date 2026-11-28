const fetch = require("node-fetch");
// model: "google/gemini-2.5-flash",
// model: "google/gemini-2.5-flash-preview-09-2025",
// "model": "google/gemini-3-flash-preview",

async function createBatchRequest(
  requestArray,
  modelName = "google/gemini-3.7-flash:batch",
) {
  return {
    custom_id: "photo-1",
    body: {
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: "Describe this product photo." },
            {
              type: "input_image",
              image_url: "https://example.com/shoe.jpg",
              detail: "auto",
            },
          ],
        },
      ],
    },
  };
}

async function openRouterApiRequest(imageLink, myPrompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  // console.log("API Key:", apiKey);
  // Replace apiKey above with a secure value in production

  // model: "google/gemini-2.5-flash-lite",
  // model: "google/gemini-2.5-flash-lite-preview-09-2025",
  // const imageUrl = "https://drive.google.com/thumbnail?sz=w1000&id=1cpHMDtvv5xoEMYqe2PdQZBpIrZIKuoba";
  // include_reasoning: true,
  /* reasoning: {
      max_tokens: 1000,
    // } */

  const apiEndpoint = "https://openrouter.ai/api/v1/chat/completions";

  /*   const payload = {
    model: "google/gemma-4-26b-a4b-it",
    reasoning: { enabled: true },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: myPrompt },
          { type: "image_url", image_url: { url: imageLink } },
        ],
      },
    ],
  };
 */
  const payload = {
    model: "google/gemini-3.8-flash",
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: myPrompt,
          },
          {
            type: "image_url",
            image_url: { url: imageLink },
          },
        ],
      },
    ],
  };

  /* reasoning: {
      effort: "high",
      exclude: false,
      enabled: true,
    },
 */

  const options = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  };

  try {
    const response = await fetch(apiEndpoint, options);
    const responseBody = await response.text();
    console.log("Response Code:", response.status);
    console.log("Response Body:", responseBody);

    // Parse the response as JSON
    const jsonResponse = JSON.parse(responseBody);
    console.log(jsonResponse);
    let output = jsonResponse.choices[0].message.content;
    return output;
  } catch (e) {
    console.error("Failed to fetch or parse response as JSON:", e.message);
  }
}

exports.handler = async (event, context) => {
  console.log("Hello from Netlify Function!");

  const objArr = JSON.parse(event.body);
  console.log("Received array of spreadsheet row objects:", objArr);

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
1. Provide a concise technical assessment (identifying the specific road name/corridor and the boundary edge where access occurs).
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
  
  let promises = [];
  let myObjs = [];
  let roadFile;
  let promiseIndices = [];
  // ID	ContourURL	WaterURL	ContourResponse	WaterResponse	RoadResponse	POINTS	calculatedPerimeterFeet	 calcFrontage	Frontage
  for (let i = 0; i < objArr.length; i++) {
    const obj = objArr[i];
    if (obj.RoadURL && obj.RoadURL.includes("https")) {
      roadFile = obj.RoadURL;
      console.log("Road File: " + roadFile);
      promises.push(openRouterApiRequest(roadFile, roadAvailabilityPrompt3));
      promiseIndices.push(myObjs.length);
      myObjs.push(obj);
    }
    else {
      console.log("No Road File for object with ID: " + obj.ID);
      obj.RoadAvailable = "No Road File";
      myObjs.push(obj);
    }
  }

  console.log("Promises:", promises);

  const results = await Promise.allSettled(promises);
  console.log("Results:", results);

  let output = [];
  for (let i = 0; i < results.length; i++) {
    const objIndex = promiseIndices[i];
    const myObj = myObjs[objIndex];
    const result = results[i];
    if (result.status === "fulfilled") {
      myObj.RoadAvailable = result.value;
    } else if (result.status === "rejected") {
      myObj.RoadAvailable = "Error: " + result.reason.message;
    }
  }

  for (let i = 0; i < myObjs.length; i++) {
    output.push(myObjs[i]);
  }

  console.log("here is the returned array");
  console.log(JSON.stringify(output));

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: "Processed results",
      results: JSON.stringify(output),
    }),
  };
};
