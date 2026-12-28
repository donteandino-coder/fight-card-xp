// Starting tasks, rewards and prizes. Dad changes them in the app. Nothing personal goes in this file.
const SEED = {
 "config": {
  "name": "",
  "glove": "#BF2018",
  "cashCapCents": 6000,
  "levelBonus": 50,
  "activityDays": [],
  "activitySet": false,
  "schoolFrom": "2027-01-04",
  "camp": {
   "start": "2027-01-04",
   "prize": ""
  },
  "bookPrize": "",
  "rev": 3,
  "schoolTo": "2027-06-28",
  "dailyFrom": "",
  "work": {
   "start": 10,
   "from": 1,
   "cap": 25,
   "rope": 3,
   "sec": 60
  },
  "off": {
   "2027-01-18": true,
   "2027-02-15": true,
   "2027-02-16": true,
   "2027-02-17": true,
   "2027-02-18": true,
   "2027-02-19": true,
   "2027-03-09": true,
   "2027-03-26": true,
   "2027-04-22": true,
   "2027-04-23": true,
   "2027-04-26": true,
   "2027-04-27": true,
   "2027-04-28": true,
   "2027-04-29": true,
   "2027-04-30": true,
   "2027-05-17": true,
   "2027-05-31": true,
   "2027-06-08": true,
   "2027-06-10": true
  }
 },
 "tasks": {
  "t-school": {
   "name": "Got to school",
   "stat": "discipline",
   "xp": 5,
   "purse": 1,
   "auto": true,
   "limit": 1,
   "active": true,
   "order": 10,
   "place": "school",
   "from": "07:00",
   "to": "09:15",
   "days": "12345",
   "school": true
  },
  "t-left": {
   "name": "Left school",
   "stat": "discipline",
   "xp": 5,
   "purse": 1,
   "auto": true,
   "limit": 1,
   "active": true,
   "order": 20,
   "place": "school",
   "from": "14:00",
   "to": "17:45",
   "days": "12345",
   "school": true
  },
  "t-home": {
   "name": "Got home",
   "stat": "discipline",
   "xp": 5,
   "purse": 1,
   "auto": true,
   "limit": 1,
   "active": true,
   "order": 30,
   "place": "home",
   "from": "14:00",
   "to": "21:30",
   "days": "12345",
   "school": true
  },
  "t-gym-in": {
   "name": "At the boxing gym",
   "stat": "body",
   "xp": 10,
   "purse": 0,
   "auto": true,
   "limit": 1,
   "active": true,
   "order": 40,
   "place": "gym",
   "from": "06:30",
   "to": "21:00",
   "days": "0123456"
  },
  "t-routine": {
   "name": "Morning routine with no reminders",
   "stat": "discipline",
   "xp": 3,
   "purse": 2,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 50,
   "days": "12345",
   "school": true
  },
  "t-bag": {
   "name": "Bag packed the night before",
   "stat": "discipline",
   "xp": 2,
   "purse": 1,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 60,
   "days": "01234",
   "eve": true
  },
  "t-read": {
   "name": "Read 20 minutes",
   "stat": "mind",
   "xp": 20,
   "purse": 5,
   "auto": false,
   "limit": 2,
   "active": true,
   "order": 70,
   "go": "books"
  },
  "t-hw": {
   "name": "Homework finished",
   "stat": "mind",
   "xp": 5,
   "purse": 5,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 80,
   "days": "12345",
   "school": true
  },
  "t-study": {
   "name": "Extra study or test prep, 20 minutes",
   "stat": "mind",
   "xp": 10,
   "purse": 5,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 90
  },
  "t-train": {
   "name": "Finished boxing training",
   "stat": "body",
   "xp": 15,
   "purse": 0,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 100
  },
  "t-bed": {
   "name": "Made the bed",
   "stat": "home",
   "xp": 2,
   "purse": 1,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 120
  },
  "t-room": {
   "name": "Room cleaned up",
   "stat": "home",
   "xp": 3,
   "purse": 3,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 130
  },
  "t-dish": {
   "name": "Dishes or trash",
   "stat": "home",
   "xp": 3,
   "purse": 3,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 140
  },
  "t-bed9": {
   "name": "In bed on time, phone charging in another room",
   "stat": "discipline",
   "xp": 5,
   "purse": 4,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 65
  },
  "t-out": {
   "name": "Left home",
   "stat": "discipline",
   "xp": 5,
   "purse": 1,
   "auto": true,
   "limit": 1,
   "active": true,
   "order": 5,
   "place": "home",
   "from": "06:00",
   "to": "09:00",
   "days": "12345",
   "school": true
  },
  "t-span": {
   "name": "Spanish, about 10 minutes",
   "stat": "mind",
   "xp": 20,
   "purse": 4,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 66,
   "go": "span"
  },
  "t-chess": {
   "name": "Play a full game of chess",
   "stat": "mind",
   "xp": 20,
   "purse": 4,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 67,
   "go": "chess"
  },
  "t-work": {
   "name": "The workout",
   "stat": "body",
   "xp": 75,
   "purse": 20,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 68,
   "go": "gym"
  },
  "t-sci": {
   "name": "Read one short science article (snexplores.org)",
   "stat": "mind",
   "xp": 5,
   "purse": 2,
   "auto": false,
   "limit": 1,
   "active": true,
   "order": 75
  }
 },
 "rewards": {
  "w-game30": {
   "name": "30 more minutes of game time",
   "type": "screen",
   "cost": 60,
   "cashCents": 0,
   "active": true
  },
  "w-workout": {
   "name": "You pick the workout we do together",
   "type": "activity",
   "cost": 80,
   "cashCents": 0,
   "active": true
  },
  "w-movie": {
   "name": "Movie night, your pick, with snacks",
   "type": "activity",
   "cost": 150,
   "cashCents": 0,
   "active": true
  },
  "w-play": {
   "name": "One hour of video games together",
   "type": "activity",
   "cost": 150,
   "cashCents": 0,
   "active": true
  },
  "w-cash5": {
   "name": "$5 cash",
   "type": "cash",
   "cost": 150,
   "cashCents": 500,
   "active": true
  },
  "w-eat": {
   "name": "You pick where we eat",
   "type": "activity",
   "cost": 250,
   "cashCents": 0,
   "active": true
  },
  "w-day": {
   "name": "Day out, your pick",
   "type": "activity",
   "cost": 800,
   "cashCents": 0,
   "active": true
  }
 },
 "boss": {
  "name": "20 reading rounds by January 10",
  "taskId": "t-read",
  "target": 20,
  "start": "2026-12-27",
  "deadline": "2027-01-10",
  "xp": 100,
  "purse": 50,
  "awarded": false
 },
 "places": {
  "school": {
   "name": "School",
   "radius": 150
  },
  "home": {
   "name": "Home",
   "radius": 120
  },
  "gym": {
   "name": "Boxing gym",
   "radius": 150
  }
 }
};
if (typeof module !== "undefined") module.exports = SEED;
