process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const cheerio = require('cheerio');

async function scrape() {
  const url = 'https://lnmiit.ac.in/transportation/';
  try {
    const response = await fetch(url);
    const html = await response.text();
    const $ = cheerio.load(html);
    
    const tables = $('table');
    const timetable = [];
    
    const today = new Date().getDay();
    const isWeekend = today === 0 || today === 6;
    const tableIndex = isWeekend ? 1 : 0;
    
    const table = tables.eq(tableIndex);
    
    table.find('tr').each((i, row) => {
      if (i === 0) return; // Skip header
      const cells = $(row).find('td');
      if (cells.length >= 4) {
        const busNo = $(cells[0]).text().trim();
        const from = $(cells[1]).text().trim();
        const to = $(cells[2]).text().trim();
        let time = $(cells[3]).text().trim().replace('.', ':');
        time = time.replace(/Noon/i, 'PM');
        
        if (!isWeekend && cells.length >= 5) {
           const days = $(cells[4]).text().trim();
           const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
           const todayName = dayNames[today];
           if (days === 'Monday' && today !== 1) return;
           if (days === 'Friday' && today !== 5) return;
        }
        
        timetable.push({ busNo, from, to, time });
      }
    });
    
    console.log(`Parsed ${timetable.length} trips for today (isWeekend: ${isWeekend}, day: ${new Date().getDay()})`);
    console.log(timetable);
  } catch (error) {
    console.error('Error:', error);
  }
}

scrape();
