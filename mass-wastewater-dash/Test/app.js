fetch("./data/data.csv")
    .then(response => response.text())
    .then(data => {
        const rows = data.trim().split("\n");
        const table = document.createElement("table");

        rows.slice(0, 11).forEach((row, rowIndex) => {
            const tr = document.createElement("tr");

            row.split(",").forEach(value => {
                const cell = document.createElement(
                    rowIndex === 0 ? "th" : "td"
                );

                cell.textContent = value;
                tr.appendChild(cell);
            });

            table.appendChild(tr);
        });

        document.body.appendChild(table);
    })
    .catch(error => {
        document.body.textContent = error;
    });