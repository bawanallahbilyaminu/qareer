# Your privacy in Qareer

There is no Qareer account, and we never receive your details. Your details, CV, letters and saved answers stay on your phone.

## What leaves your phone

- **To the AI service you connect:** the text of your CV, your school and work history, your skills, the job advert, the form questions, and the interview answers you ask it to check. The app first takes out the names of your referees, your name, phone number, email, address, date of birth and NIN. The request goes straight from your phone to that service, with your own key.
- **To job websites:** requests for public job lists, like any browser. If you turn on job alerts, Qareer also does this once a day while it is closed. See [Job alerts](#job-alerts).
- **To GitHub, once a day:** a question whether a newer version of Qareer is out. It holds nothing about you.
- **To us, once a day, from version 1.2.0:** that the app was opened, so that we know how many phones use it. See [Counting phones](#counting-phones).
- **To an employer:** only what is on the form or email that you send yourself. Some forms save or upload as you fill them, before you press Submit.

## AI keys

A key is kept in your phone's secure storage. It is sent only to the service it belongs to, and it is not in your backup file. You can remove it in **My details**, **Your AI**.

Each AI service has its own rules. Google and Mistral may use what free users send to improve their AI. Anthropic [normally deletes API data within 30 days](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data.).

## Job alerts

From version 1.3.0 you can turn on job alerts. They are off until you do. Your phone then reads a few pages of the public job lists once a day and compares them with your details on the phone itself. Nothing about you is sent, no AI is used, and there is no server of ours in between. The notifications are made on your phone. They can show a job's title on your lock screen, which you can hide in your phone's settings.

Android asks you to allow notifications. Qareer also asks to start its daily look again after the phone restarts. To stop it, switch off **Job alerts** in **My details**.

## Deleting your data

**My details** has a button that deletes everything Qareer keeps on your phone.

## Counting phones

From version 1.2.0, Qareer counts how many phones use it. The app tells you first, and sends nothing before that notice was shown. After that, on a day when you open it, it sends one message to our server at bgod.dev with exactly this:

- the version of the app
- whether this is the first time ever, this week and this month that this phone is counted: three times yes or no, worked out on your phone
- a random number made for that one message, so that a message sent twice on a bad connection is counted once

There is no name, no account, and no number for you or your phone, so we cannot connect one day with another. Nothing about your details, CV, jobs, answers or what you do in the app is sent.

As with any message on the internet, our server sees your IP address. It is used for a moment to work out the country and to stop floods of messages, and it is not stored with the counts. The server also keeps ordinary access logs, with IP addresses, for security and to fix errors. The counts themselves are kept, because they say nothing about any one person.

**To stop it:** press **Turn it off** on the notice, or go to **My details**, **About Qareer** and switch off **Count this phone**. The app then sends us nothing. The code is in [app.js](../app/src/main/assets/www/js/app.js) (`countMe`) and [Net.java](../app/src/main/java/ng/com/halalnumeriq/qareer/Net.java) (`opened`). Versions before 1.2.0 count nothing.

## The web page

This part is about the page at qareer.halalnumeriq.com.ng, not the app.

We count visits to the page, to learn which posts bring people to it and which parts they use. We do this in two ways, both with our own software on our own server:

- **The page's report, at bgod.dev,** records the page or campaign link you came from, the links and buttons you press, how far you scroll and how long the page is open, and your country, language, screen width, browser, operating system and kind of device. It is deleted after 180 days.
- **A shared counter for all our sites, at stats.qonfirm.cloud,** records the website or campaign link you came from, your country, the kind of device, browser and operating system, and whether you pressed a download link. It is deleted after 24 months, and its backups 14 days later.

The page sets no cookies, and no analytics or advertising company receives anything. Your IP address is used for a moment to work out the country and a code that changes every day; it is not stored with the counts, and we cannot follow anyone from one day to the next. The server also keeps ordinary access logs, with IP addresses, for security and to fix errors.

If you do not want to be counted, open [qareer.halalnumeriq.com.ng/?stats=off](https://qareer.halalnumeriq.com.ng/?stats=off) once in the browser you use, which keeps that choice in that browser only and stops both counts, or turn on Do Not Track or Global Privacy Control in it.

The page is run by Halal Numeriq Limited, Sokoto, Nigeria. Questions: [hello@halalnumeriq.com.ng](mailto:hello@halalnumeriq.com.ng).
