/// <reference types="vitest" />

import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FriendsPanel } from "./FriendsPanel";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Friendship, FriendRequest } from "../../hooks/useFriends";

describe("FriendsPanel", () => {
  const mockFriends: Friendship[] = [
    {
      friendId: "friend1",
      acceptedAt: new Date().toISOString(),
      profile: { id: "friend1", username: "myfriend", fullName: "My Friend", streakCount: 5, createdAt: "" }
    }
  ];

  const mockIncoming: FriendRequest[] = [
    {
      id: "req1",
      status: "pending",
      createdAt: new Date().toISOString(),
      direction: "incoming",
      otherUserId: "stranger1",
      otherProfile: { id: "stranger1", username: "stranger", fullName: null, streakCount: 0, createdAt: "" }
    }
  ];

  // Default mock implementation must return a Promise because 
  // the component calls it on mount inside useEffect.
  const mockSearchProfiles = vi.fn().mockResolvedValue([]);

  const mockProps = {
    friends: mockFriends,
    incomingRequests: mockIncoming,
    outgoingRequests: [],
    isLoading: false,
    error: null,
    onSendRequest: vi.fn().mockResolvedValue(undefined),
    onAcceptRequest: vi.fn().mockResolvedValue(undefined),
    onDeclineRequest: vi.fn().mockResolvedValue(undefined),
    onCancelRequest: vi.fn().mockResolvedValue(undefined),
    searchProfiles: mockSearchProfiles,
    activeFriendId: null,
    onSelectFriend: vi.fn(),
    messages: [],
    onSendMessage: vi.fn().mockResolvedValue(undefined)
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Ensure the mock always returns a promise for new tests
    mockSearchProfiles.mockResolvedValue([]);
  });

  it("renders friend list correctly", async () => {
    render(<FriendsPanel {...mockProps} />);
    await waitFor(() => expect(screen.getByText("myfriend")).toBeDefined());
    expect(screen.getByText("Streak: 5 • Joined —")).toBeDefined();
  });

  it("renders incoming requests", async () => {
    render(<FriendsPanel {...mockProps} />);
    await waitFor(() => expect(screen.getByText("stranger")).toBeDefined());
    expect(screen.getByText("Accept")).toBeDefined();
    expect(screen.getByText("Decline")).toBeDefined();
  });

  it("calls onAcceptRequest when accept button clicked", async () => {
    render(<FriendsPanel {...mockProps} />);
    await waitFor(() => expect(screen.getByText("Accept")).toBeDefined());
    fireEvent.click(screen.getByText("Accept"));
    expect(mockProps.onAcceptRequest).toHaveBeenCalledWith("req1");
  });

  it("calls onSelectFriend when friend is clicked", async () => {
    render(<FriendsPanel {...mockProps} />);
    await waitFor(() => expect(screen.getByText("myfriend")).toBeDefined());
    fireEvent.click(screen.getByText("myfriend"));
    expect(mockProps.onSelectFriend).toHaveBeenCalledWith("friend1");
  });

  it("renders message area when friend selected", async () => {
    render(<FriendsPanel {...mockProps} activeFriendId="friend1" showMessages={true} />);
    await waitFor(() => expect(screen.getByPlaceholderText("Write a message")).toBeDefined());
  });

  it("submits message when form filled", async () => {
    render(<FriendsPanel {...mockProps} activeFriendId="friend1" showMessages={true} />);
    
    await waitFor(() => expect(screen.getByPlaceholderText("Write a message")).toBeDefined());
    const input = screen.getByPlaceholderText("Write a message");
    fireEvent.change(input, { target: { value: "Hello!" } });
    
    const button = screen.getByText("Send");
    fireEvent.click(button);

    await waitFor(() => {
        expect(mockProps.onSendMessage).toHaveBeenCalledWith("Hello!");
    });
  });

  it("displays error message when present", async () => {
    render(<FriendsPanel {...mockProps} error="Network error" />);
    await waitFor(() => expect(screen.getByText("Network error")).toBeDefined());
  });
});
