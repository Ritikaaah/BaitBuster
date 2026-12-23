// Backend API address
const API_URL = "http://127.0.0.1:8000/analyze";


// Get HTML elements
const websiteName = document.getElementById("website-name");
const websiteUrl = document.getElementById("website-url");

const scanButton = document.getElementById("scan-button");

// Elements for links found on the webpage
const linksSection = document.getElementById("links-section");
const linksMessage = document.getElementById("links-message");
const linksList = document.getElementById("links-list");

// Store the link selected by the user
let selectedUrl = "";

const resultSection = document.getElementById("result-section");
const riskBadge = document.getElementById("risk-badge");
const riskScore = document.getElementById("risk-score");
const riskDescription = document.getElementById("risk-description");
const scoreFill = document.getElementById("score-fill");
const findingsList = document.getElementById("findings-list");

// Elements for redirect destination results
const destinationSection = document.getElementById("destination-section");
const destinationUrl = document.getElementById("destination-url");

const destinationRiskBadge = document.getElementById("destination-risk-badge");
const destinationRiskScore = document.getElementById("destination-risk-score");
const destinationRiskDescription = document.getElementById("destination-risk-description");

const destinationScoreFill = document.getElementById("destination-score-fill");
const destinationFindingsList = document.getElementById("destination-findings-list");

const errorMessage = document.getElementById("error-message");


// Store the currently active website URL
let currentUrl = "";

// EXTRACT LINKS FROM THE ACTIVE WEBPAGE
async function extractPageLinks() {

    try {

        const results = await chrome.scripting.executeScript({

            target: { tabId: (await chrome.tabs.query({
                active: true,
                currentWindow: true
            }))[0].id },

            func: () => {

                const links = Array.from(
                    document.querySelectorAll("a[href]")
                );

                return links.map(link => ({

                    text: link.innerText.trim() ||
                          link.textContent.trim(),

                    url: link.href

                })).filter(link => {

                    try {

                        const parsedUrl = new URL(link.url);
                        const excludedWords = [
                            "help centre",
                            "help center",
                            "help",
                            "privacy",
                            "terms",
                            "policy",
                            "feedback",
                            "accessibility"
                        ];
                        const linkText = link.text.toLowerCase();

                        return (
                            ["http:", "https:"].includes(parsedUrl.protocol) &&
                            parsedUrl.origin !== window.location.origin &&
                            !excludedWords.some(word => linkText.includes(word))
                        );

                    } catch (error) {

                        return false;

                    }

                });

            }

        });

        const extractedLinks = results[0]?.result || [];

        // Remove duplicate URLs
        const uniqueLinks = Array.from(
            new Map(
                extractedLinks.map(link => [link.url, link])
            ).values()
        );

        return uniqueLinks;

    } catch (error) {

        console.error("Link extraction failed:", error);

        return [];

    }
}

// DISPLAY LINKS FOUND ON THE WEBPAGE
function displayPageLinks(links) {

    linksList.replaceChildren();

    if (links.length === 0) {
        linksMessage.textContent =
            "No accessible links were found on this page.";

        linksSection.classList.remove("hidden");
        return;
    }

    linksMessage.textContent =
        `${links.length} links found. Select one to analyse.`;

    links.forEach(function (link) {

        const item = document.createElement("button");

        item.className = "link-option";
        item.type = "button";

        const linkText = document.createElement("span");
        linkText.textContent = link.text || link.url;

        const linkUrl = document.createElement("small");
        linkUrl.textContent = link.url;

        item.appendChild(linkText);
        item.appendChild(linkUrl);

        item.addEventListener("click", function () {

            selectedUrl = link.url;
            scanButton.disabled = false;
            scanButton.querySelector("span:first-child").textContent =
                "Analyse selected link";

            linksList.querySelectorAll(".link-option")
                .forEach(option => {
                    option.classList.remove("selected");
                });

            item.classList.add("selected");

            linksMessage.textContent =
                "Link selected. You can now analyse it.";
        });

        linksList.appendChild(item);
    });

    linksSection.classList.remove("hidden");
}

// GET THE CURRENT CHROME TAB
function loadCurrentWebsite() {

    chrome.tabs.query(
        { active: true, currentWindow: true },
        function (tabs) {

            const tab = tabs[0];

            if (!tab || !tab.url) {
                websiteName.textContent = "Website unavailable";
                websiteUrl.textContent = "Open a regular website";
                scanButton.disabled = true;
                return;
            }

            currentUrl = tab.url;

            try {
                const parsedUrl = new URL(currentUrl);

                if (!["http:", "https:"].includes(parsedUrl.protocol)) {
                    throw new Error("Unsupported website");
                }

                websiteName.textContent = parsedUrl.hostname;
                websiteUrl.textContent = currentUrl;

            } catch (error) {

                websiteName.textContent = "Unsupported page";
                websiteUrl.textContent =
                    "Open a website using HTTP or HTTPS";

                scanButton.disabled = true;
            }
        }
    );
}

// DISPLAY AN ERROR MESSAGE
function showError(message) {

    errorMessage.textContent = message;

    errorMessage.classList.remove("hidden");

    resultSection.classList.add("hidden");
    destinationSection.classList.add("hidden");
}

// ANALYZE THE WEBSITE
async function analyzeWebsite() {

    // Analyse the selected link if one exists.
    // Otherwise, analyse the current website.
    const urlToAnalyze = selectedUrl || currentUrl;

    if (!urlToAnalyze) {
        showError("No valid URL is available.");
        return;
    }

    // Hide previous results and errors
    resultSection.classList.add("hidden");
    destinationSection.classList.add("hidden");
    errorMessage.classList.add("hidden");

    // Show loading state
    scanButton.disabled = true;
    scanButton.querySelector("span:first-child").textContent =
        "Analysing website...";

    try {

        // Send URL to our FastAPI backend
        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                url: urlToAnalyze
            })
        });


        // Convert JSON response into a JavaScript object
        const data = await response.json();


        // Handle unsuccessful responses
        if (!response.ok) {

            throw new Error(
                data.detail || "Unable to analyse this website."
            );
        }


        // Display the analysis
        displayResults(data);

    } catch (error) {

        showError(
            error.message.includes("Failed to fetch")
                ? "Cannot connect to BaitBuster. Make sure the backend server is running."
                : error.message
        );

    } finally {

        // Restore the scan button
        scanButton.disabled = false;

        scanButton.querySelector("span:first-child").textContent =
            selectedUrl
                ? "Analyse selected link"
                : "Analyse this website";
    }
}

//DISPLAY THE RESULTS
function displayResults(data) {

    const risk = data.risk;

    const score = risk.score;
    const category = risk.category.toLowerCase();


    // Display risk score
    riskScore.textContent = String(score).padStart(2, "0");

    // Display risk category
    riskBadge.textContent = category.toUpperCase();

    riskBadge.className = "risk-badge " + category;


    // Display an appropriate explanation
    if (category === "high") {

        riskDescription.textContent =
            "Multiple concerning indicators detected.";

    } else if (category === "medium") {

        riskDescription.textContent =
            "Some indicators deserve closer attention.";

    } else {

        riskDescription.textContent =
            "Few suspicious indicators detected.";
    }


    // Update score bar
    scoreFill.style.width = score + "%";

    scoreFill.className = "score-fill " + category;


    // Display suspicious findings for the original URL
    displayFindings(data.findings);

    // Display redirect destination results, if available
    displayDestinationResults(
        data.destination_url,
        data.destination_result
    );

    // Show the original result section
    resultSection.classList.remove("hidden");
}

// DISPLAY REDIRECT DESTINATION RESULTS
function displayDestinationResults(url, result) {

    // Hide the section if no redirect was detected
    if (!url || !result) {
        destinationSection.classList.add("hidden");
        return;
    }

    const risk = result.risk;

    const score = risk.score;
    const category = risk.category.toLowerCase();

    // Display destination URL
    destinationUrl.textContent = url;

    // Display risk score
    destinationRiskScore.textContent =
        String(score).padStart(2, "0");

    // Display risk category
    destinationRiskBadge.textContent =
        category.toUpperCase();

    destinationRiskBadge.className =
        "risk-badge " + category;

    // Display risk explanation
    if (category === "high") {

        destinationRiskDescription.textContent =
            "Multiple concerning indicators detected.";

    } else if (category === "medium") {

        destinationRiskDescription.textContent =
            "Some indicators deserve closer attention.";

    } else {

        destinationRiskDescription.textContent =
            "Few suspicious indicators detected.";
    }

    // Update score bar
    destinationScoreFill.style.width = score + "%";

    destinationScoreFill.className =
        "score-fill " + category;

    // Display destination findings
    displayFindingsInList(
        result.findings,
        destinationFindingsList
    );

    // Show destination section
    destinationSection.classList.remove("hidden");
}

// DISPLAY FINDINGS FOR ANY RESULT SECTION
function displayFindings(findings) {
    displayFindingsInList(findings, findingsList);
}


// REUSABLE FINDINGS DISPLAY
function displayFindingsInList(findings, targetList) {

    // Clear previous findings
    targetList.replaceChildren();

    // Handle URLs with no suspicious findings
    if (findings.length === 0) {

        const message = document.createElement("p");

        message.className = "finding-message";

        message.textContent =
            "No suspicious indicators were detected by our current checks.";

        targetList.appendChild(message);

        return;
    }

    // Display every finding
    findings.forEach(function (finding) {

        const item = document.createElement("div");

        item.className = "finding-item";

        const name = document.createElement("p");

        name.className = "finding-name";

        name.textContent = finding.rule;

        const description = document.createElement("p");

        description.className = "finding-message";

        description.textContent = finding.message;

        const severity = document.createElement("span");

        severity.className = "finding-severity";

        severity.textContent =
            "SEVERITY: " + finding.severity.toUpperCase();

        item.appendChild(name);
        item.appendChild(description);
        item.appendChild(severity);

        targetList.appendChild(item);
    });
}

// Button event to trigger website analysis
scanButton.addEventListener("click", analyzeWebsite);

// INITIALIZE THE POPUP
async function initializePopup() {

    loadCurrentWebsite();

    const links = await extractPageLinks();

    displayPageLinks(links);
}

initializePopup();