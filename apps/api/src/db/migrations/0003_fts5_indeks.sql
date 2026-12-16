CREATE VIRTUAL TABLE IF NOT EXISTS `segments_fts` USING fts5(
  `text`,
  content='segments',
  content_rowid='rowid',
  tokenize='unicode61'
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `segments_ai` AFTER INSERT ON `segments` BEGIN
  INSERT INTO `segments_fts`(`rowid`, `text`) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `segments_ad` AFTER DELETE ON `segments` BEGIN
  INSERT INTO `segments_fts`(`segments_fts`, `rowid`, `text`) VALUES ('delete', old.rowid, old.text);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `segments_au` AFTER UPDATE ON `segments` BEGIN
  INSERT INTO `segments_fts`(`segments_fts`, `rowid`, `text`) VALUES ('delete', old.rowid, old.text);
  INSERT INTO `segments_fts`(`rowid`, `text`) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
INSERT INTO `segments_fts`(`segments_fts`) VALUES ('rebuild');
--> statement-breakpoint
CREATE VIRTUAL TABLE IF NOT EXISTS `items_fts` USING fts5(
  `title`,
  `description`,
  content='items',
  content_rowid='rowid',
  tokenize='unicode61'
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `items_ai` AFTER INSERT ON `items` BEGIN
  INSERT INTO `items_fts`(`rowid`, `title`, `description`) VALUES (new.rowid, new.title, new.description);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `items_ad` AFTER DELETE ON `items` BEGIN
  INSERT INTO `items_fts`(`items_fts`, `rowid`, `title`, `description`) VALUES ('delete', old.rowid, old.title, old.description);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `items_au` AFTER UPDATE ON `items` BEGIN
  INSERT INTO `items_fts`(`items_fts`, `rowid`, `title`, `description`) VALUES ('delete', old.rowid, old.title, old.description);
  INSERT INTO `items_fts`(`rowid`, `title`, `description`) VALUES (new.rowid, new.title, new.description);
END;
--> statement-breakpoint
INSERT INTO `items_fts`(`items_fts`) VALUES ('rebuild');
