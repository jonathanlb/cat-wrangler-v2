import express from 'express';
import http from 'http';
import { AddressInfo } from 'net';
import { DescriptionArchive } from '../src/descriptionarchive';
import { Server } from '../src/server';
import { TimeKeeper } from '../src/timekeeper';

interface TestResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function get(port: number, path: string): Promise<TestResponse> {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname: '127.0.0.1', port, path }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        resolve({
          status: res.statusCode || 0,
          headers: res.headers,
          body,
        });
      });
    });
    req.on('error', reject);
  });
}

describe('GET /event/ical/:dateTimeId', () => {
  test('serves an .ics download with calendar headers and timezone', async () => {
    const tk = new TimeKeeper({
      dbFilename: ':memory:',
      email: 'hobbits@ringmail.com',
      icalOrgName: 'Bag End Schedule',
      siteURL: 'https://bagend.hob',
      timezone: 'America/Chicago',
    });
    const db = await tk.setup();
    const venueId = await tk.createVenue(db, 'Baggins End', 'The Shire');
    const eventId = await tk.createEvent(db, 'Elevensies', venueId, 'Be a hobbit');
    const dtId = await tk.createDateTime(db, eventId, '2022-12-01', '08:39', '45m');
    tk.openDb = jest.fn().mockResolvedValue({
      ...db,
      get: db.get.bind(db),
      all: db.all.bind(db),
      close: jest.fn(),
    });

    const app = express();
    const router = express.Router();
    new Server({
      router,
      timekeeper: tk,
      descriptionArchive: new DescriptionArchive({ dbFilename: ':memory:' }),
    }).setupEventGet();
    app.use(router);

    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;

      const okRes = await get(port, `/event/ical/${dtId}`);
      expect(okRes.status).toBe(200);
      expect(okRes.headers['content-type']).toContain('text/calendar');
      expect(okRes.headers['content-disposition']).toBe('attachment; filename="event.ics"');
      expect(okRes.body).toContain('BEGIN:VCALENDAR');
      expect(okRes.body).toContain('SUMMARY:Elevensies');
      expect(okRes.body).toContain('DTSTART;TZID=America/Chicago:20221201T083900');
      expect(okRes.body).toContain('DTEND;TZID=America/Chicago:20221201T092400');
      expect(okRes.body).toContain('END:VCALENDAR');

      const badRes = await get(port, '/event/ical/not-a-number');
      expect(badRes.status).toBe(400);
      expect(badRes.headers['content-disposition']).toBeUndefined();

      const missingRes = await get(port, '/event/ical/999');
      expect(missingRes.status).toBe(404);
      expect(missingRes.headers['content-disposition']).toBeUndefined();
      expect(missingRes.headers['content-type']).not.toContain('text/calendar');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.close();
    }
  });

  test('returns HTTP 500 without calendar download headers on unexpected error', async () => {
    const tk = new TimeKeeper({
      dbFilename: ':memory:',
      email: 'hobbits@ringmail.com',
      icalOrgName: 'Bag End Schedule',
      siteURL: 'https://bagend.hob',
    });
    const fakeDb = { close: jest.fn() };
    tk.openDb = jest.fn().mockResolvedValue(fakeDb);
    tk.getICal = jest.fn().mockRejectedValue(new Error('db failure'));

    const app = express();
    const router = express.Router();
    new Server({
      router,
      timekeeper: tk,
      descriptionArchive: new DescriptionArchive({ dbFilename: ':memory:' }),
    }).setupEventGet();
    app.use(router);

    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const res = await get(port, '/event/ical/1');
      expect(res.status).toBe(500);
      expect(res.body).toContain('db failure');
      expect(res.headers['content-disposition']).toBeUndefined();
      expect(res.headers['content-type']).not.toContain('text/calendar');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
